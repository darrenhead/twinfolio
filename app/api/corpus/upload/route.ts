import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";
import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

import { isAdminRequest } from "@/lib/auth/admin";
import { isSameOrigin } from "@/lib/auth/same-origin";
import { config } from "@/lib/config";
import { canWriteEnv, setEnvLocalKeys } from "@/lib/keys/env-file";
import { CORPUS_EXTS, isIndexable, isRichExt } from "@/lib/rag/corpus-formats";
import { resolveGeminiApiKey } from "@/lib/rag/types";
import { getOrCreateStore, uploadFilesToStore } from "@/lib/rag/file-search-index";
import { buildLocalIndex } from "@/lib/rag/local-index";
import { blobEnabled, canWriteVectors } from "@/lib/rag/vectors-file";
import { writeCorpusFile } from "@/lib/rag/corpus-store";

// Writes uploaded corpus files to content/ + re-indexes them — server-only. The
// index step can run long (per-file File Search upload), so allow up to 5 min.
export const runtime = "nodejs";
export const maxDuration = 300;

const ALLOWED = new Set<string>(CORPUS_EXTS);
const MAX_BYTES = 20 * 1024 * 1024; // 20MB per file
const MAX_FILES = 25;
const MAX_TOTAL_BYTES = 100 * 1024 * 1024; // 100MB aggregate

/**
 * Re-index the corpus right after an upload so the twin's memory reflects the new
 * files immediately — no separate "Re-index in Settings" trip. Returns whether
 * anything was actually re-indexed. Best-effort: the caller swallows failures so
 * a flaky index never fails the upload itself.
 *
 *   • local backend      → rebuild the embeddings index (reads FS + Blob).
 *   • filesearch backend → upload JUST the new files into the EXISTING store
 *     (incremental — never re-pushes the whole corpus, so no duplicate chunks).
 *     With no store yet, indexing is left to the explicit Settings provision (it
 *     creates the store), so an upload can't race a second store before the env
 *     reload picks up the first. File Search reads local paths, so the text-only
 *     Blob path (prod) can't incrementally index here.
 *   • none backend / no key / read-only → nothing to do.
 */
async function autoIndex(
  newFilePaths: string[],
  useBlob: boolean,
  backend: "local" | "filesearch" | "none",
): Promise<boolean> {
  if (backend === "local") {
    if (!canWriteVectors()) return false;
    await buildLocalIndex();
    return true;
  }
  if (backend === "filesearch") {
    const apiKey = resolveGeminiApiKey();
    if (!apiKey || useBlob || newFilePaths.length === 0) return false;
    const ai = new GoogleGenAI({ apiKey });
    // Auto-provision on the FIRST upload so a dropped PDF/doc indexes with no
    // separate "Re-index" trip. getOrCreateStore reuses the configured store
    // when present and creates one otherwise; we persist the name AND set it on
    // process.env so the running dev server uses it immediately (config.rag
    // reads env), which also prevents a second upload from leaking a duplicate
    // store before an .env reload. Persistence is dev-only (read-only fs in prod).
    let storeName = config.rag.storeName.trim();
    if (!storeName) {
      const created = await getOrCreateStore(ai, `${config.site.name}-corpus`, "");
      storeName = created.storeName.trim();
      if (storeName && canWriteEnv()) {
        setEnvLocalKeys({ GEMINI_FILE_SEARCH_STORE_NAME: storeName });
        process.env.GEMINI_FILE_SEARCH_STORE_NAME = storeName;
      }
    }
    if (!storeName) return false;
    await uploadFilesToStore(ai, storeName, newFilePaths);
    return true;
  }
  return false;
}

/** Make a filename safe to join under content/ (no slashes, no traversal). */
function sanitize(name: string): string {
  const base = name
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+/, "");
  return base || "upload.txt";
}

/**
 * Sanitize a project slug for use in a `project-<slug>-…` filename. Same safe
 * charset as `sanitize()`, but drops dots/extensions (a slug is a path segment,
 * not a filename) so the prefix stays a clean token. Empty → null (treated as a
 * global upload). Path-traversal safe: no slashes survive.
 */
function sanitizeSlug(raw: string): string | null {
  const safe = raw
    .replace(/[^a-zA-Z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+/, "")
    .replace(/[-.]+$/, "");
  return safe || null;
}

/** Avoid clobbering an existing corpus file — suffix on collision. */
function uniqueName(dir: string, safe: string): string {
  if (!existsSync(join(dir, safe))) return safe;
  const ext = extname(safe);
  const stem = basename(safe, ext);
  for (let i = 2; i < 1000; i++) {
    const candidate = `${stem}-${i}${ext}`;
    if (!existsSync(join(dir, candidate))) return candidate;
  }
  return `${stem}-${ext}`;
}

/**
 * POST /api/corpus/upload — accept multipart "files", drop them into the corpus
 * directory, and auto-index the new files so the twin's memory updates right away
 * (see autoIndex — incremental for File Search, full rebuild for local). Admin-
 * gated and dev-only for rich/binary formats (the serverless filesystem is read-
 * only); in prod, add files to content/ in the repo or use Blob for text.
 */
export async function POST(req: Request) {
  if (!isAdminRequest(req)) {
    return NextResponse.json({ error: "admin_locked" }, { status: 401 });
  }
  if (!isSameOrigin(req)) {
    return NextResponse.json({ error: "bad_origin" }, { status: 403 });
  }
  if (!canWriteEnv() && !blobEnabled()) {
    return NextResponse.json(
      {
        error: "read_only",
        message:
          "Uploads need a writable corpus. Add Vercel Blob (set BLOB_READ_WRITE_TOKEN) to upload in production, or add files to content/ in the repo and redeploy.",
      },
      { status: 400 },
    );
  }

  // Optional ?slug=<project> scopes the upload to a project: files are saved as
  // `project-<slug>-<name>.md` so the public project page can list them. Absent
  // → a normal global corpus upload (unchanged path).
  const slug = sanitizeSlug(new URL(req.url).searchParams.get("slug") ?? "");

  // Optional ?backend= override (local|filesearch): onboarding uploads happen
  // BEFORE the chosen backend is saved to twinfolio.json, so the dropzone passes
  // the draft backend to index immediately. Falls back to the persisted config.
  const backendParam = new URL(req.url).searchParams.get("backend");
  const effectiveBackend: "local" | "filesearch" | "none" =
    backendParam === "local" || backendParam === "filesearch"
      ? backendParam
      : config.rag.backend;

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const files = form.getAll("files").filter((f): f is File => f instanceof File);
  if (files.length === 0) {
    return NextResponse.json({ error: "no_files" }, { status: 400 });
  }
  if (files.length > MAX_FILES) {
    return NextResponse.json(
      { error: "too_many_files", message: `Upload at most ${MAX_FILES} files at once.` },
      { status: 413 },
    );
  }
  if (files.reduce((n, f) => n + f.size, 0) > MAX_TOTAL_BYTES) {
    return NextResponse.json(
      { error: "too_large", message: "That batch exceeds the 100MB total upload limit." },
      { status: 413 },
    );
  }

  const contentDir = resolve(process.cwd(), config.rag.contentDir);
  // Prod with Blob → write to Blob (text only); dev → the content dir.
  const useBlob = !canWriteEnv() && blobEnabled();
  try {
    if (!useBlob) mkdirSync(contentDir, { recursive: true });
    const written: string[] = [];
    // Absolute paths of FS writes — what File Search needs to index incrementally
    // (the Blob path stores text only and yields no local path).
    const writtenPaths: string[] = [];
    const skipped: string[] = [];
    for (const file of files) {
      const ext = extname(file.name).toLowerCase();
      if (!ALLOWED.has(ext) || file.size > MAX_BYTES || file.size === 0) {
        skipped.push(file.name);
        continue;
      }
      const buf = Buffer.from(await file.arrayBuffer());
      if (buf.length === 0 || buf.length > MAX_BYTES) {
        skipped.push(file.name);
        continue;
      }
      // Project uploads get a `project-<slug>-` prefix so the project page can
      // list them; global uploads keep the bare sanitized name.
      const named = slug ? `project-${slug}-${sanitize(file.name)}` : sanitize(file.name);
      if (useBlob) {
        // The Blob corpus is text-only (the local index reads text); rich formats
        // (PDF, Office, images) need File Search or committing to the repo.
        if (isRichExt(file.name)) {
          skipped.push(file.name);
          continue;
        }
        await writeCorpusFile(named, buf.toString("utf8"));
        written.push(named);
      } else {
        const safe = uniqueName(contentDir, named);
        writeFileSync(join(contentDir, safe), buf);
        written.push(safe);
        writtenPaths.push(join(contentDir, safe));
      }
    }
    if (written.length === 0) {
      return NextResponse.json(
        {
          error: "unsupported",
          message: "Unsupported or oversized files. Accepts text, PDF, Office docs, and PNG/JPEG images under 20MB.",
        },
        { status: 400 },
      );
    }
    // Refresh the twin's memory immediately (best-effort — never fail the upload).
    const indexed = await autoIndex(writtenPaths, useBlob, effectiveBackend).catch((err) => {
      console.warn("[api/corpus/upload] auto-index failed:", err);
      return false;
    });
    // Honesty: which just-saved files won't actually GROUND on the current backend
    // (e.g. a PDF on the Local backend)? The client surfaces these + a nudge so the
    // success toast never claims a file is in memory when it isn't.
    const unindexable = written.filter((n) => !isIndexable(n, effectiveBackend));
    const unindexableNote =
      unindexable.length === 0
        ? undefined
        : effectiveBackend === "none"
          ? "Retrieval is off — turn on Local or File Search in Settings to ground your corpus."
          : "Local memory grounds text, PDFs & images. Word/PowerPoint/Excel docs need the File Search backend.";
    return NextResponse.json({
      ok: true,
      written,
      skipped,
      count: written.length,
      indexed,
      unindexable,
      unindexableNote,
    });
  } catch (err) {
    console.error("[api/corpus/upload] write failed:", err);
    return NextResponse.json(
      { error: "write_failed", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
