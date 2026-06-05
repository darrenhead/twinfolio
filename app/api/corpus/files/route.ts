import { basename, extname } from "node:path";
import { NextResponse } from "next/server";

import { isAdminRequest } from "@/lib/auth/admin";
import { isSameOrigin } from "@/lib/auth/same-origin";
import { canWriteEnv } from "@/lib/keys/env-file";
import { blobEnabled } from "@/lib/rag/vectors-file";
import { listProjectFiles } from "@/lib/rag/corpus-helpers";
import {
  DELETABLE_EXT,
  TEXT_EXT,
  safeExistingName,
  safeNewName,
} from "@/lib/rag/corpus-name";
import {
  corpusFileExists,
  deleteCorpusFile,
  readCorpusFile,
  writeCorpusFile,
} from "@/lib/rag/corpus-store";

export const runtime = "nodejs";

const MAX_TEXT_BYTES = 2 * 1024 * 1024; // 2MB per edited doc

/** Shared admin + same-origin gate. Returns an error response, or null to pass. */
function gate(req: Request): NextResponse | null {
  if (!isAdminRequest(req)) {
    return NextResponse.json({ error: "admin_locked" }, { status: 401 });
  }
  if (!isSameOrigin(req)) {
    return NextResponse.json({ error: "bad_origin" }, { status: 403 });
  }
  return null;
}

function readOnlyResponse(verb: string): NextResponse {
  return NextResponse.json(
    {
      error: "read_only",
      message: `${verb} needs a writable corpus. Add Vercel Blob (set BLOB_READ_WRITE_TOKEN), or edit content/ in the repo and redeploy.`,
    },
    { status: 400 },
  );
}

/**
 * GET /api/corpus/files?name=foo.md — read ONE corpus file's text (Read). Admin-
 * gated + same-origin. Text files only; PDFs return `editable:false` so the UI
 * can show a "binary, can't preview" note instead of garbage.
 */
export async function GET(req: Request) {
  const blocked = gate(req);
  if (blocked) return blocked;

  const url = new URL(req.url);

  // ?slug=<project> — list a project's uploaded files (project-<slug>-*). The
  // editor's ProjectFiles manager fetches this to show + refresh its list.
  const slug = url.searchParams.get("slug");
  if (slug) {
    try {
      return NextResponse.json({ files: await listProjectFiles(slug) });
    } catch (err) {
      console.error("[api/corpus/files] list failed:", err);
      return NextResponse.json({ files: [] });
    }
  }

  const name = url.searchParams.get("name");
  // A .pdf is valid in the corpus but not text-editable here.
  if (typeof name === "string" && extname(name).toLowerCase() === ".pdf") {
    const safe = basename(name);
    return NextResponse.json({ name: safe, editable: false, text: "" });
  }

  const safe = safeExistingName(name, TEXT_EXT);
  if (!safe) return NextResponse.json({ error: "invalid_name" }, { status: 400 });

  try {
    const text = await readCorpusFile(safe);
    if (text == null) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json({ name: safe, editable: true, text });
  } catch (err) {
    console.error("[api/corpus/files] read failed:", err);
    return NextResponse.json(
      { error: "read_failed", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}

/**
 * PUT /api/corpus/files — create or update a text corpus file (Update + the
 * create-from-scratch path). Body: { name, text, create? }. With `create:true`
 * the name is sanitized and a same-name collision 409s; otherwise it upserts an
 * existing file by its (already-safe) name. Admin-gated, same-origin, writable.
 */
export async function PUT(req: Request) {
  const blocked = gate(req);
  if (blocked) return blocked;
  if (!canWriteEnv() && !blobEnabled()) return readOnlyResponse("Saving");

  let body: { name?: string; text?: string; create?: boolean };
  try {
    body = (await req.json()) as { name?: string; text?: string; create?: boolean };
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  if (typeof body.text !== "string") {
    return NextResponse.json({ error: "invalid_text" }, { status: 400 });
  }
  if (Buffer.byteLength(body.text, "utf8") > MAX_TEXT_BYTES) {
    return NextResponse.json(
      { error: "too_large", message: "That document exceeds the 2MB text limit." },
      { status: 413 },
    );
  }

  const creating = body.create === true;
  const safe = creating ? safeNewName(body.name) : safeExistingName(body.name, TEXT_EXT);
  if (!safe) {
    return NextResponse.json(
      { error: "invalid_name", message: "Use a .md, .mdx, or .txt filename." },
      { status: 400 },
    );
  }

  try {
    if (creating && (await corpusFileExists(safe))) {
      return NextResponse.json(
        { error: "exists", message: `“${safe}” already exists — pick another name or edit it.` },
        { status: 409 },
      );
    }
    await writeCorpusFile(safe, body.text);
    return NextResponse.json({ ok: true, name: safe, created: creating });
  } catch (err) {
    console.error("[api/corpus/files] write failed:", err);
    return NextResponse.json(
      { error: "write_failed", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/corpus/files — remove a file from the corpus directory. Admin-
 * gated, same-origin. Needs a writable corpus (Blob, or the dev fs). Path-
 * sanitized: only a bare filename in content/ with an allowed extension.
 */
export async function DELETE(req: Request) {
  const blocked = gate(req);
  if (blocked) return blocked;
  if (!canWriteEnv() && !blobEnabled()) return readOnlyResponse("Deleting");

  let body: { name?: string };
  try {
    body = (await req.json()) as { name?: string };
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const safe = safeExistingName(body.name, DELETABLE_EXT);
  if (!safe) return NextResponse.json({ error: "invalid_name" }, { status: 400 });

  try {
    await deleteCorpusFile(safe);
    return NextResponse.json({ ok: true, deleted: safe });
  } catch (err) {
    console.error("[api/corpus/files] delete failed:", err);
    return NextResponse.json(
      { error: "delete_failed", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
