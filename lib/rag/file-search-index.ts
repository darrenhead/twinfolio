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
      config: { displayName: relative(process.cwd(), file), mimeType: mimeTypeForPath(file) },
    });
    await waitForOperation(ai, op);
    indexed += 1;
  }
  return indexed;
}
