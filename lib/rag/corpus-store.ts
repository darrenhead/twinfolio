// ─────────────────────────────────────────────────────────────────────────────
// corpus-store.ts — where the corpus SOURCE files live (SERVER-ONLY).
//
// Mirrors the vectors store: Vercel Blob when configured (so new files added
// from the deployed admin / interview persist + can be re-indexed with NO
// redeploy), otherwise the filesystem content dir (dev + committed baseline).
//
// Blob files override bundled files of the same name, and the two are merged on
// read — so a fresh deploy's committed corpus stays visible alongside anything
// added live. Local backend = plain-text docs (File Search handles PDFs).
// ─────────────────────────────────────────────────────────────────────────────
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { config } from "@/lib/config";
import { CORPUS_EXTS, IMAGE_EXTS } from "@/lib/rag/corpus-formats";
import { blobEnabled } from "@/lib/rag/vectors-file";

const CORPUS_BLOB_PREFIX = "twinfolio/content/";
/** Text docs the local index can embed + the editor can open (UTF-8). */
const TEXT = /\.(md|mdx|txt)$/i;
/** Image formats the local index captions + embeds (PNG/JPEG). From corpus-formats. */
const IMAGE = new RegExp(`\\.(${IMAGE_EXTS.map((e) => e.slice(1)).join("|")})$`, "i");
/** PDFs the local index text-extracts (via unpdf) + embeds as plain text. */
const PDF = /\.pdf$/i;
/** Everything the admin lists as corpus data — text + rich (PDF, Office, image)
 *  formats File Search reads. Built from the canonical CORPUS_EXTS set. */
const LISTABLE = new RegExp(`\\.(${CORPUS_EXTS.map((e) => e.slice(1)).join("|")})$`, "i");

export type CorpusFile = { name: string; sizeKb: number; ext: string };

/** Lowercased extension incl. the dot, e.g. ".md" / ".pdf". */
function extOf(name: string): string {
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.slice(i).toLowerCase() : "";
}

function contentDir(): string {
  return resolve(process.cwd(), config.rag.contentDir);
}

function fsFiles(match: RegExp): { name: string; bytes: number }[] {
  try {
    return readdirSync(contentDir(), { withFileTypes: true })
      .filter((e) => e.isFile() && match.test(e.name) && !e.name.startsWith("."))
      .map((e) => {
        let bytes = 0;
        try {
          bytes = statSync(join(contentDir(), e.name)).size;
        } catch {
          /* ignore */
        }
        return { name: e.name, bytes };
      });
  } catch {
    return [];
  }
}

/**
 * List corpus files for the admin — bundled content/ merged with Blob (Blob
 * wins by name). Includes PDFs (shown as "File Search only" data); the `ext`
 * lets the UI pick an icon and route binaries away from the text editor.
 */
export async function listCorpus(): Promise<CorpusFile[]> {
  const sizes = new Map<string, number>();
  for (const f of fsFiles(LISTABLE)) sizes.set(f.name, f.bytes);

  if (blobEnabled()) {
    try {
      const { list } = await import("@vercel/blob");
      const { blobs } = await list({ prefix: CORPUS_BLOB_PREFIX });
      for (const b of blobs) {
        const name = b.pathname.slice(CORPUS_BLOB_PREFIX.length);
        if (name && LISTABLE.test(name)) sizes.set(name, b.size ?? 0);
      }
    } catch (err) {
      console.error("[rag/corpus] Blob list failed:", err);
    }
  }

  return [...sizes.entries()]
    .map(([name, bytes]) => ({ name, sizeKb: Math.max(1, Math.round(bytes / 1024)), ext: extOf(name) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Read every TEXT corpus doc as { name, text }. Used by the local index builder
 * and the twin map — PDFs are skipped here (not UTF-8; File Search handles them).
 */
export async function readCorpusDocs(): Promise<{ name: string; text: string }[]> {
  const docs = new Map<string, string>();
  for (const f of fsFiles(TEXT)) {
    try {
      docs.set(f.name, readFileSync(join(contentDir(), f.name), "utf8"));
    } catch {
      /* ignore */
    }
  }
  if (blobEnabled()) {
    try {
      const { list } = await import("@vercel/blob");
      const { blobs } = await list({ prefix: CORPUS_BLOB_PREFIX });
      for (const b of blobs) {
        const name = b.pathname.slice(CORPUS_BLOB_PREFIX.length);
        if (name && TEXT.test(name)) {
          const res = await fetch(b.url, { cache: "no-store" });
          docs.set(name, await res.text());
        }
      }
    } catch (err) {
      console.error("[rag/corpus] Blob read failed:", err);
    }
  }
  return [...docs.entries()].map(([name, text]) => ({ name, text }));
}

/**
 * Read every IMAGE corpus file as { name, bytes }. Used by the local index
 * builder to caption + embed images (PNG/JPEG). Mirrors readCorpusDocs: bundled
 * content/ merged with Blob, Blob winning by name. Returns raw bytes (Buffer) —
 * the captioner base64-encodes them for the vision model. Never throws: a single
 * unreadable file is skipped.
 */
export async function readCorpusImages(): Promise<{ name: string; bytes: Buffer }[]> {
  const images = new Map<string, Buffer>();
  for (const f of fsFiles(IMAGE)) {
    try {
      images.set(f.name, readFileSync(join(contentDir(), f.name)));
    } catch {
      /* ignore */
    }
  }
  if (blobEnabled()) {
    try {
      const { list } = await import("@vercel/blob");
      const { blobs } = await list({ prefix: CORPUS_BLOB_PREFIX });
      for (const b of blobs) {
        const name = b.pathname.slice(CORPUS_BLOB_PREFIX.length);
        if (name && IMAGE.test(name)) {
          try {
            const res = await fetch(b.url, { cache: "no-store" });
            if (res.ok) {
              images.set(name, Buffer.from(await res.arrayBuffer()));
            }
          } catch {
            /* skip this image */
          }
        }
      }
    } catch (err) {
      console.error("[rag/corpus] Blob image read failed:", err);
    }
  }
  return [...images.entries()].map(([name, bytes]) => ({ name, bytes }));
}

/**
 * Read every PDF corpus file as { name, bytes }. Used by the local index builder
 * to text-extract (via unpdf) + embed PDFs without a Gemini key. Mirrors
 * readCorpusImages: bundled content/ merged with Blob, Blob winning by name.
 * Never throws — a single unreadable PDF is skipped.
 */
export async function readCorpusPdfs(): Promise<{ name: string; bytes: Buffer }[]> {
  const pdfs = new Map<string, Buffer>();
  for (const f of fsFiles(PDF)) {
    try {
      pdfs.set(f.name, readFileSync(join(contentDir(), f.name)));
    } catch {
      /* ignore */
    }
  }
  if (blobEnabled()) {
    try {
      const { list } = await import("@vercel/blob");
      const { blobs } = await list({ prefix: CORPUS_BLOB_PREFIX });
      for (const b of blobs) {
        const name = b.pathname.slice(CORPUS_BLOB_PREFIX.length);
        if (name && PDF.test(name)) {
          try {
            const res = await fetch(b.url, { cache: "no-store" });
            if (res.ok) pdfs.set(name, Buffer.from(await res.arrayBuffer()));
          } catch {
            /* skip this pdf */
          }
        }
      }
    } catch (err) {
      console.error("[rag/corpus] Blob pdf read failed:", err);
    }
  }
  return [...pdfs.entries()].map(([name, bytes]) => ({ name, bytes }));
}

/**
 * Read ONE corpus doc's text by name (Blob wins over the bundled file, same as
 * the list/merge rule). Returns null if it doesn't exist. Text files only —
 * PDFs aren't UTF-8 and shouldn't be routed here.
 */
export async function readCorpusFile(name: string): Promise<string | null> {
  if (blobEnabled()) {
    try {
      const { list } = await import("@vercel/blob");
      const { blobs } = await list({ prefix: CORPUS_BLOB_PREFIX + name, limit: 1 });
      const b = blobs.find((x) => x.pathname === CORPUS_BLOB_PREFIX + name);
      if (b) {
        const res = await fetch(b.url, { cache: "no-store" });
        if (res.ok) return await res.text();
      }
    } catch (err) {
      console.error("[rag/corpus] Blob read-one failed:", err);
    }
  }
  try {
    const p = join(contentDir(), name);
    if (existsSync(p)) return readFileSync(p, "utf8");
  } catch {
    /* ignore */
  }
  return null;
}

/** Whether a corpus file with this exact name already exists (FS or Blob). */
export async function corpusFileExists(name: string): Promise<boolean> {
  return (await listCorpus()).some((f) => f.name === name);
}

/** Write a corpus file — Blob when configured, else the content dir (dev). */
export async function writeCorpusFile(name: string, text: string): Promise<void> {
  if (blobEnabled()) {
    const { put } = await import("@vercel/blob");
    await put(CORPUS_BLOB_PREFIX + name, text, {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "text/markdown",
    });
    return;
  }
  const dir = contentDir();
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, name), text, "utf8");
}

/**
 * Rename a corpus file. Blob: read the old text, write it under the new name,
 * delete the old object (there's no native move). FS: a plain rename. Both
 * backends are touched the same way the other primitives split — so a rename
 * works in dev and in a Blob-backed deploy alike. Text docs only (the editor +
 * the rename UI gate to text extensions; PDFs aren't renamable here).
 */
export async function renameCorpusFile(oldName: string, newName: string): Promise<void> {
  if (blobEnabled()) {
    const text = await readCorpusFile(oldName);
    if (text != null) {
      await writeCorpusFile(newName, text);
      await deleteCorpusFile(oldName);
      return;
    }
    // Fall through to the FS path: the file may be a bundled doc with no Blob
    // copy yet (Blob wins on read, but bundled files live on the filesystem).
  }
  try {
    const dir = contentDir();
    const from = join(dir, oldName);
    const to = join(dir, newName);
    if (existsSync(from)) {
      mkdirSync(dir, { recursive: true });
      renameSync(from, to);
    }
  } catch (err) {
    console.error("[rag/corpus] rename failed:", err);
    throw err;
  }
}

/**
 * Remove a corpus file from Blob (if present) and the dev content dir. Returns
 * whether a bundled filesystem copy SURVIVED the delete: on a read-only deploy
 * a file committed to content/ can't be unlinked, so it reappears in the merged
 * list and keeps grounding answers. Callers must surface that honestly — the
 * file has to be removed from content/ in the repo and pushed (or deleted via
 * the git-mode admin) to go away for real.
 */
export async function deleteCorpusFile(name: string): Promise<{ stillCommitted: boolean }> {
  if (blobEnabled()) {
    try {
      const { list, del } = await import("@vercel/blob");
      const { blobs } = await list({ prefix: CORPUS_BLOB_PREFIX + name, limit: 1 });
      const b = blobs.find((x) => x.pathname === CORPUS_BLOB_PREFIX + name);
      if (b) await del(b.url);
    } catch (err) {
      console.error("[rag/corpus] Blob delete failed:", err);
    }
  }
  const p = join(contentDir(), name);
  try {
    if (existsSync(p)) unlinkSync(p);
  } catch {
    /* read-only fs — detected just below */
  }
  let stillCommitted = false;
  try {
    stillCommitted = existsSync(p);
  } catch {
    stillCommitted = false;
  }
  return { stillCommitted };
}

/** Whether corpus files can be written here (Blob anywhere, or dev FS). */
export function canWriteCorpus(): boolean {
  return blobEnabled() || process.env.NODE_ENV === "development";
}
