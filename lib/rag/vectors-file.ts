// ─────────────────────────────────────────────────────────────────────────────
// vectors-file.ts — storage for the local embeddings index (SERVER-ONLY).
//
// The index is a single JSON blob (chunk text + embedding vector). Where it
// lives depends on the environment:
//   • Vercel Blob   — when BLOB_READ_WRITE_TOKEN is set. Runtime-writable, so the
//                     admin can Re-index in PRODUCTION with no redeploy.
//   • Filesystem    — dev (content/.vectors.json — gitignored in this upstream
//                     repo; the Go-live publish force-adds it to the OWNER'S own
//                     repo, and `npm run embed` rebuilds it on every Vercel
//                     build) or the read-only bundled fallback on hosts
//                     without Blob.
// Loaded once + cached in memory, keyed by mtime / Blob upload time so updates
// hot-reload without a restart.
// ─────────────────────────────────────────────────────────────────────────────
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import { config } from "@/lib/config";
import { EMBED_DIM, resolveEmbedModel } from "@/lib/rag/embeddings";

export const VECTORS_FILENAME = ".vectors.json";
/** Stable Blob key so reads + writes hit the same object. */
export const VECTORS_BLOB_KEY = "twinfolio/vectors.json";

export type VectorChunk = {
  id: string;
  source: string;
  text: string;
  vector: number[];
};

export type VectorsFile = {
  model: string;
  dim: number;
  builtAt: string;
  chunks: VectorChunk[];
};

/** Filesystem path of the committed/bundled vectors file. */
export function vectorsPath(): string {
  return resolve(process.cwd(), config.rag.contentDir, VECTORS_FILENAME);
}

/** Vercel Blob is the runtime-writable store (set BLOB_READ_WRITE_TOKEN). */
export function blobEnabled(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

/** Can the index be (re)built in this environment? Blob anywhere, or dev FS. */
export function canWriteVectors(): boolean {
  return blobEnabled() || process.env.NODE_ENV === "development";
}

type Cache = { key: string; data: VectorsFile };
let cache: Cache | null = null;

function parse(raw: string): VectorsFile | null {
  try {
    const d = JSON.parse(raw) as VectorsFile;
    if (!d || !Array.isArray(d.chunks)) return null;
    // Dimension guard: an index built with a different embedding model (e.g. a
    // committed 768-dim Gemini file after the OpenRouter swap) lives in a
    // different vector space — cosine against it is meaningless and `dot()` would
    // silently compare only the min-length prefix. Treat a mismatch as stale
    // (→ retrieve() returns [] → persona-only) until a re-index rebuilds it.
    if (typeof d.dim === "number" && d.dim !== EMBED_DIM) {
      console.warn(
        `[rag/vectors] index dim ${d.dim} ≠ expected ${EMBED_DIM} — stale (re-index needed); ignoring.`,
      );
      return null;
    }
    // Model guard: the dim stamp comes from the EMBED_DIM constant, so it can't
    // catch a config-level embedding-model change (same dim, different vector
    // space — dot() would silently compare cross-space garbage). Compare the
    // stamped model id against the one queries will embed with; a mismatch is
    // stale too.
    const expectedModel = resolveEmbedModel();
    if (typeof d.model === "string" && d.model.trim() && d.model !== expectedModel) {
      console.warn(
        `[rag/vectors] index model "${d.model}" ≠ configured "${expectedModel}" — stale (re-index needed); ignoring.`,
      );
      return null;
    }
    return d;
  } catch {
    return null;
  }
}

function loadFromFs(): VectorsFile | null {
  const path = vectorsPath();
  try {
    if (!existsSync(path)) return null;
    const key = `fs:${statSync(path).mtimeMs}`;
    if (cache?.key === key) return cache.data;
    const data = parse(readFileSync(path, "utf8"));
    if (data) cache = { key, data };
    return data;
  } catch {
    return null;
  }
}

/**
 * Load the vectors index — Blob first (when configured), else the bundled file.
 * Cached warm; a fresh Blob upload or file edit invalidates via its key.
 */
export async function loadVectors(): Promise<VectorsFile | null> {
  if (blobEnabled()) {
    try {
      const { list } = await import("@vercel/blob");
      const { blobs } = await list({ prefix: VECTORS_BLOB_KEY, limit: 1 });
      const blob = blobs.find((b) => b.pathname === VECTORS_BLOB_KEY) ?? blobs[0];
      if (blob) {
        const uploaded = blob.uploadedAt instanceof Date ? blob.uploadedAt.toISOString() : String(blob.uploadedAt);
        const key = `blob:${uploaded}`;
        if (cache?.key === key) return cache.data;
        const res = await fetch(blob.url, { cache: "no-store" });
        const data = parse(await res.text());
        if (data) {
          cache = { key, data };
          return data;
        }
      }
    } catch (err) {
      console.error("[rag/vectors] Blob load failed; using bundled file:", err);
    }
  }
  return loadFromFs();
}

/**
 * Persist the vectors index. Blob when configured (works in production, updates
 * without a redeploy), else the filesystem (dev/build). Returns where it landed.
 */
export async function saveVectors(data: VectorsFile): Promise<{ where: "blob" | "fs" }> {
  const json = JSON.stringify(data);
  cache = null;
  if (blobEnabled()) {
    const { put } = await import("@vercel/blob");
    await put(VECTORS_BLOB_KEY, json, {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
    });
    return { where: "blob" };
  }
  writeFileSync(vectorsPath(), json, "utf8");
  return { where: "fs" };
}

/** Lightweight status for the admin (chunk count + size + where it lives). */
export async function vectorsStatus(): Promise<{
  chunks: number;
  bytes: number;
  builtAt: string | null;
  where: "blob" | "fs" | "none";
}> {
  const data = await loadVectors();
  if (!data) return { chunks: 0, bytes: 0, builtAt: null, where: "none" };
  return {
    chunks: data.chunks.length,
    bytes: Buffer.byteLength(JSON.stringify(data)),
    builtAt: data.builtAt ?? null,
    where: blobEnabled() ? "blob" : "fs",
  };
}
