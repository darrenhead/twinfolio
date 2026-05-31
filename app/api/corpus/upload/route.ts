import { mkdirSync, writeFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { NextResponse } from "next/server";

import { isAdminRequest } from "@/lib/auth/admin";
import { config } from "@/lib/config";
import { canWriteEnv } from "@/lib/keys/env-file";

// Writes uploaded corpus files to content/ — server-only, dev-only.
export const runtime = "nodejs";
export const maxDuration = 60;

const ALLOWED = new Set([".md", ".mdx", ".txt", ".pdf"]);
const MAX_BYTES = 20 * 1024 * 1024; // 20MB

/** Make a filename safe to join under content/ (no slashes, no traversal). */
function sanitize(name: string): string {
  const base = name
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+/, "");
  return base || "upload.txt";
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
  if (!canWriteEnv()) {
    return NextResponse.json(
      {
        error: "read_only",
        message:
          "Uploads are a local-dev convenience. In production, add files to your content/ folder in the repo and redeploy.",
      },
      { status: 400 },
    );
  }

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

  const contentDir = resolve(process.cwd(), config.rag.contentDir);
  try {
    mkdirSync(contentDir, { recursive: true });
    const written: string[] = [];
    const skipped: string[] = [];
    for (const file of files) {
      const ext = extname(file.name).toLowerCase();
      if (!ALLOWED.has(ext) || file.size > MAX_BYTES || file.size === 0) {
        skipped.push(file.name);
        continue;
      }
      const safe = sanitize(file.name);
      const buf = Buffer.from(await file.arrayBuffer());
      writeFileSync(join(contentDir, safe), buf);
      written.push(safe);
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
