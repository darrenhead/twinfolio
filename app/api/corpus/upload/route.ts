import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";
import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

import { isAdminRequest } from "@/lib/auth/admin";
import { isSameOrigin } from "@/lib/auth/same-origin";
import { config } from "@/lib/config";
import { githubAuthFromCookie, type GitHubAuth } from "@/lib/config/github-auth";
import { canWriteEnv } from "@/lib/keys/env-file";
import { CORPUS_EXTS, isIndexable, isRichExt } from "@/lib/rag/corpus-formats";
import { resolveGeminiApiKey } from "@/lib/rag/types";
import {
  corpusDisplayName,
  deleteDocsByDisplayNames,
  getOrCreateStore,
  persistStoreName,
  uploadFilesToStore,
} from "@/lib/rag/file-search-index";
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

/** What auto-indexing actually did — `reason` explains a false `indexed`, so
 *  the upload toast never renders a silent indexing failure as plain success. */
type AutoIndexResult = { indexed: boolean; reason?: string };

/**
 * Re-index the corpus right after an upload so the twin's memory reflects the new
 * files immediately — no separate "Re-index in Settings" trip. Returns whether
 * anything was actually re-indexed, plus a human reason when it wasn't. Best-
 * effort: the caller catches throws so a flaky index never fails the upload.
 *
 *   • local backend      → rebuild the embeddings index (reads FS + Blob).
 *   • filesearch backend → upload JUST the new files into the store (replace-
 *     by-displayName first, so a re-upload never stacks duplicate chunks),
 *     auto-provisioning a store on the first upload. File Search reads local
 *     paths, so the text-only Blob path (prod) can't incrementally index here.
 *   • none backend / no key / read-only → nothing to do (reason explains why).
 */
async function autoIndex(
  newFilePaths: string[],
  useBlob: boolean,
  backend: "local" | "filesearch" | "none",
  auth: GitHubAuth | null,
): Promise<AutoIndexResult> {
  if (backend === "local") {
    if (!canWriteVectors()) {
      return {
        indexed: false,
        reason: "Indexing is read-only on this host — the index rebuilds on the next deploy.",
      };
    }
    await buildLocalIndex();
    return { indexed: true };
  }
  if (backend === "filesearch") {
    const apiKey = resolveGeminiApiKey();
    if (!apiKey) {
      return {
        indexed: false,
        reason: "File Search needs a Gemini API key — add one under Models, then Re-index.",
      };
    }
    if (useBlob || newFilePaths.length === 0) {
      return {
        indexed: false,
        reason:
          "File Search can't index Blob-stored uploads — commit the files to content/ in your repo, or switch retrieval to Local vectors.",
      };
    }
    const ai = new GoogleGenAI({ apiKey });
    // Auto-provision on the FIRST upload so a dropped PDF/doc indexes with no
    // separate "Re-index" trip. getOrCreateStore reuses the configured store
    // when present and creates one otherwise; persistStoreName makes a new one
    // live in this process + .env.local (dev) + twinfolio.json, which also
    // prevents a second upload from leaking a duplicate store before an .env
    // reload.
    let storeName = config.rag.storeName.trim();
    const hadStore = storeName.length > 0;
    if (!hadStore) {
      const created = await getOrCreateStore(ai, `${config.site.name}-corpus`, "");
      storeName = created.storeName.trim();
      if (storeName) await persistStoreName(storeName, auth);
    }
    if (!storeName) {
      return { indexed: false, reason: "The File Search store was created but returned no name." };
    }
    // Replace-by-name: a re-upload of an existing file must replace its store
    // document, not pile a duplicate on top (uploads are purely additive).
    if (hadStore) {
      await deleteDocsByDisplayNames(ai, storeName, newFilePaths.map(corpusDisplayName));
    }
    await uploadFilesToStore(ai, storeName, newFilePaths);
    return { indexed: true };
  }
  return { indexed: false };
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
    // Per-file skip reasons ("name (over 20MB)") + whether every skip was a
    // rich file rejected by the text-only Blob corpus — that case deserves an
    // honest, prod-specific message instead of the generic format one.
    const skipDetails: string[] = [];
    let blobRichSkips = 0;
    const skip = (name: string, reason: string) => {
      skipped.push(name);
      skipDetails.push(`${name} (${reason})`);
    };
    for (const file of files) {
      const ext = extname(file.name).toLowerCase();
      if (!ALLOWED.has(ext)) {
        skip(file.name, "unsupported format");
        continue;
      }
      if (file.size > MAX_BYTES) {
        skip(file.name, "over 20MB");
        continue;
      }
      if (file.size === 0) {
        skip(file.name, "empty");
        continue;
      }
      const buf = Buffer.from(await file.arrayBuffer());
      if (buf.length === 0) {
        skip(file.name, "empty");
        continue;
      }
      if (buf.length > MAX_BYTES) {
        skip(file.name, "over 20MB");
        continue;
      }
      // Project uploads get a `project-<slug>-` prefix so the project page can
      // list them; global uploads keep the bare sanitized name.
      const named = slug ? `project-${slug}-${sanitize(file.name)}` : sanitize(file.name);
      if (useBlob) {
        // The Blob corpus is text-only (the local index reads text); rich formats
        // (PDF, Office, images) need File Search or committing to the repo.
        if (isRichExt(file.name)) {
          skip(file.name, "deployed uploads are text-only");
          blobRichSkips += 1;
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
      // Honest rejection: on a Blob-backed deploy, rich files aren't "unsupported"
      // — they just can't be stored here. Say so instead of re-listing formats
      // the request actually matched.
      const allBlobRich = blobRichSkips > 0 && blobRichSkips === skipped.length;
      return NextResponse.json(
        {
          error: "unsupported",
          skipped,
          message: allBlobRich
            ? "PDFs, Office docs, and images can't be uploaded on a deployed site — the Blob corpus stores text only. Commit them to content/ in your repo and push, or upload .md/.txt files here."
            : `Nothing was saved — ${skipDetails.join(", ")}. Accepts text, PDF, Office docs, and PNG/JPEG images under 20MB.`,
        },
        { status: 400 },
      );
    }
    // Refresh the twin's memory immediately (best-effort — never fail the upload).
    const auth = githubAuthFromCookie(req.headers.get("cookie"));
    const indexResult = await autoIndex(writtenPaths, useBlob, effectiveBackend, auth).catch(
      (err): AutoIndexResult => {
        console.warn("[api/corpus/upload] auto-index failed:", err);
        return {
          indexed: false,
          reason: `Saved, but indexing failed — your twin can't search these yet (${
            err instanceof Error ? err.message : String(err)
          }). Retry from Settings → Re-index.`,
        };
      },
    );
    const indexed = indexResult.indexed;
    // Honesty: which just-saved files won't actually GROUND on the current backend
    // (e.g. a Word doc on the Local backend)? Combined with any per-file skips and
    // the auto-index failure reason, so the toast never renders a silent indexing
    // failure (bad key, quota, upload error) as plain success.
    const unindexable = written.filter((n) => !isIndexable(n, effectiveBackend));
    const formatNote =
      unindexable.length === 0
        ? undefined
        : effectiveBackend === "none"
          ? "Retrieval is off — turn on Local or File Search in Settings to ground your corpus."
          : "Local memory grounds text, PDFs & images. Word/PowerPoint/Excel docs need the File Search backend.";
    const skipNote = skipDetails.length > 0 ? `Skipped: ${skipDetails.join(", ")}.` : undefined;
    const noteParts = [formatNote, indexed ? undefined : indexResult.reason, skipNote].filter(
      (n): n is string => Boolean(n),
    );
    const unindexableNote = noteParts.length > 0 ? noteParts.join(" ") : undefined;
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
