import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";
import { NextResponse } from "next/server";

import { isAdminRequest } from "@/lib/auth/admin";
import { isSameOrigin } from "@/lib/auth/same-origin";
import { config } from "@/lib/config";
import { canWriteEnv } from "@/lib/keys/env-file";
import { blobEnabled } from "@/lib/rag/vectors-file";
import { writeCorpusFile } from "@/lib/rag/corpus-store";

// Writes uploaded corpus files to content/ — server-only, dev-only.
export const runtime = "nodejs";
export const maxDuration = 60;

const ALLOWED = new Set([".md", ".mdx", ".txt", ".pdf"]);
const MAX_BYTES = 20 * 1024 * 1024; // 20MB per file
const MAX_FILES = 25;
const MAX_TOTAL_BYTES = 100 * 1024 * 1024; // 100MB aggregate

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
 * POST /api/corpus/upload — accept multipart "files" and drop them into the
 * corpus directory so they get indexed on the next provision. Admin-gated and
 * dev-only (the serverless filesystem is read-only); in prod, instruct the
 * owner to add files to content/ in the repo instead.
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
        // The Blob corpus is text-only (the local index reads text); a PDF
        // would need File Search or committing to the repo.
        if (ext === ".pdf") {
          skipped.push(file.name);
          continue;
        }
        await writeCorpusFile(named, buf.toString("utf8"));
        written.push(named);
      } else {
        const safe = uniqueName(contentDir, named);
        writeFileSync(join(contentDir, safe), buf);
        written.push(safe);
      }
    }
    if (written.length === 0) {
      return NextResponse.json(
        { error: "unsupported", message: "Only .md, .txt, .mdx, or .pdf files under 20MB." },
        { status: 400 },
      );
    }
    return NextResponse.json({ ok: true, written, skipped, count: written.length });
  } catch (err) {
    console.error("[api/corpus/upload] write failed:", err);
    return NextResponse.json(
      { error: "write_failed", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
