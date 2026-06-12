// ─────────────────────────────────────────────────────────────────────────────
// file-search-index.ts — shared Gemini File Search INDEXING helpers (SERVER-ONLY).
//
// The write side of File Search (the read side is FileSearchBackend in
// file-search.ts). One place for "create/reuse a store" + "upload these files
// into it", used by both /api/corpus/provision (full re-index of the corpus) and
// /api/corpus/upload (incremental — index just the files that were added). New
// stores are created with a multimodal embedding model so images are retrievable.
// ─────────────────────────────────────────────────────────────────────────────
import { existsSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import {
  GoogleGenAI,
  type Operation,
  type UploadToFileSearchStoreResponse,
} from "@google/genai";

import { getConfigStore } from "@/lib/config/get-store";
import type { GitHubAuth } from "@/lib/config/github-auth";
import { canWriteEnv, setEnvLocalKeys } from "@/lib/keys/env-file";
import {
  MULTIMODAL_EMBEDDING_MODEL,
  isCorpusExt,
  mimeTypeForPath,
} from "@/lib/rag/corpus-formats";

type UploadOperation = Operation<UploadToFileSearchStoreResponse>;

const POLL_INTERVAL_MS = 2000;
const POLL_TIMEOUT_MS = 5 * 60 * 1000;

/** Recursively collect every supported corpus file under `dir` (skips dotfiles). */
export function walkCorpus(dir: string): string[] {
  const out: string[] = [];
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    if (entry.startsWith(".")) continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...walkCorpus(full));
    } else if (isCorpusExt(entry)) {
      out.push(full);
    }
  }
  return out;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/** Poll a long-running upload operation until it's done (or times out). */
export async function waitForOperation(ai: GoogleGenAI, operation: UploadOperation): Promise<void> {
  let op: UploadOperation = operation;
  const deadline = Date.now() + POLL_TIMEOUT_MS;
  while (!op.done) {
    if (Date.now() > deadline) {
      throw new Error("Timed out waiting for the upload operation to finish.");
    }
    await sleep(POLL_INTERVAL_MS);
    op = await ai.operations.get({ operation: op });
  }
  if (op.error) {
    throw new Error(`Upload operation failed: ${JSON.stringify(op.error)}`);
  }
}

/**
 * Reuse the configured store, or create a fresh one. New stores get a multimodal
 * embedding model so images ground; existing stores are reused as-is (re-running
 * indexes into the same store rather than leaking a new billable one). Returns
 * the store name and whether it was just created (the caller persists the name).
 */
export async function getOrCreateStore(
  ai: GoogleGenAI,
  displayName: string,
  existingStoreName: string,
): Promise<{ storeName: string; created: boolean }> {
  const existing = existingStoreName.trim();
  if (existing) return { storeName: existing, created: false };
  const store = await ai.fileSearchStores.create({
    config: { displayName, embeddingModel: MULTIMODAL_EMBEDDING_MODEL },
  });
  return { storeName: store.name ?? "", created: true };
}

/**
 * Persist a just-created store's name EVERYWHERE the app reads it, so retries,
 * second machines, and redeploys reuse this store instead of leaking a fresh,
 * orphaned, billable one. The single shared helper for every runtime creation
 * path (provision, upload auto-provision, interview save):
 *   • process.env — live, so THIS process retrieves + uploads against it now;
 *   • .env.local  — dev only (the prod filesystem is read-only);
 *   • twinfolio.json via the ConfigStore — survives a lost .env.local and, in
 *     git-mode, travels with the repo ("git is the database").
 * Degrade-safe: a config-write failure (read-only host without git-mode) logs
 * and continues — the env var still carries the name for this deploy.
 */
export async function persistStoreName(
  storeName: string,
  auth?: GitHubAuth | null,
): Promise<{ persistedToConfig: boolean }> {
  process.env.GEMINI_FILE_SEARCH_STORE_NAME = storeName;
  if (canWriteEnv()) {
    try {
      setEnvLocalKeys({ GEMINI_FILE_SEARCH_STORE_NAME: storeName });
    } catch (err) {
      console.warn("[rag/file-search-index] .env.local store-name write failed:", err);
    }
  }
  try {
    const store = getConfigStore(auth);
    const cfg = await store.readConfig();
    if (cfg.rag.storeName !== storeName) {
      await store.writeConfig({ ...cfg, rag: { ...cfg.rag, storeName } });
    }
    return { persistedToConfig: true };
  } catch (err) {
    console.warn("[rag/file-search-index] config store-name write failed:", err);
    return { persistedToConfig: false };
  }
}

/** The displayName a corpus file is uploaded under (repo-relative path) — the
 *  shared key for replace-by-name de-duplication across provision + upload. */
export function corpusDisplayName(file: string): string {
  return relative(process.cwd(), file);
}

/**
 * Delete every store document whose displayName is in `displayNames`, so a
 * re-upload REPLACES the previous copy instead of stacking duplicates (File
 * Search uploads are otherwise purely additive). One list pass, per-doc
 * deletes. Best-effort + degrade-safe: a failed delete logs and continues, and
 * a failed list never blocks the upload that follows.
 */
export async function deleteDocsByDisplayNames(
  ai: GoogleGenAI,
  storeName: string,
  displayNames: string[],
): Promise<void> {
  if (displayNames.length === 0) return;
  const wanted = new Set(displayNames);
  try {
    const pager = await ai.fileSearchStores.documents.list({ parent: storeName });
    for await (const doc of pager) {
      if (doc.displayName && wanted.has(doc.displayName) && doc.name) {
        try {
          await ai.fileSearchStores.documents.delete({ name: doc.name });
        } catch (err) {
          console.warn("[rag/file-search-index] stale doc delete failed:", err);
        }
      }
    }
  } catch (err) {
    console.warn("[rag/file-search-index] doc list for de-dup failed:", err);
  }
}

/** Single-name convenience over {@link deleteDocsByDisplayNames} (the interview
 *  save uses it to replace the one canonical profile doc). */
export async function deleteDocsByDisplayName(
  ai: GoogleGenAI,
  storeName: string,
  displayName: string,
): Promise<void> {
  await deleteDocsByDisplayNames(ai, storeName, [displayName]);
}

/** Upload each file into the store (with its MIME type), waiting on each. Returns the count. */
export async function uploadFilesToStore(
  ai: GoogleGenAI,
  storeName: string,
  files: string[],
): Promise<number> {
  let indexed = 0;
  for (const file of files) {
    const op = await ai.fileSearchStores.uploadToFileSearchStore({
      fileSearchStoreName: storeName,
      file,
      config: { displayName: corpusDisplayName(file), mimeType: mimeTypeForPath(file) },
    });
    await waitForOperation(ai, op);
    indexed += 1;
  }
  return indexed;
}
