import { existsSync, unlinkSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";
import { NextResponse } from "next/server";

import { isAdminRequest } from "@/lib/auth/admin";
import { isSameOrigin } from "@/lib/auth/same-origin";
import { config } from "@/lib/config";
import { canWriteEnv } from "@/lib/keys/env-file";

export const runtime = "nodejs";

const ALLOWED = new Set([".md", ".mdx", ".txt", ".pdf"]);

/**
 * DELETE /api/corpus/files — remove a file from the corpus directory. Admin-
 * gated, same-origin, dev-only (the prod fs is read-only; remove from content/
 * in the repo and redeploy instead). Path-sanitized: only a bare filename in
 * content/ with an allowed extension can be deleted.
 */
export async function DELETE(req: Request) {
  if (!isAdminRequest(req)) {
    return NextResponse.json({ error: "admin_locked" }, { status: 401 });
  }
  if (!isSameOrigin(req)) {
    return NextResponse.json({ error: "bad_origin" }, { status: 403 });
  }
  if (!canWriteEnv()) {
    return NextResponse.json(
      {
        error: "read_only",
        message: "Deleting is a local-dev action — in production, remove the file from content/ and redeploy.",
      },
      { status: 400 },
    );
  }

  let body: { name?: string };
  try {
    body = (await req.json()) as { name?: string };
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const safe = basename(typeof body.name === "string" ? body.name : "");
  if (!safe || safe.startsWith(".") || !ALLOWED.has(extname(safe).toLowerCase())) {
    return NextResponse.json({ error: "invalid_name" }, { status: 400 });
  }

  const contentDir = resolve(process.cwd(), config.rag.contentDir);
  const target = resolve(contentDir, safe);
  // Defense-in-depth: the resolved path must stay inside content/.
  if (target !== join(contentDir, safe) || !target.startsWith(contentDir)) {
    return NextResponse.json({ error: "invalid_name" }, { status: 400 });
  }
  if (!existsSync(target)) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  try {
    unlinkSync(target);
    return NextResponse.json({ ok: true, deleted: safe });
  } catch (err) {
    console.error("[api/corpus/files] delete failed:", err);
    return NextResponse.json(
      { error: "delete_failed", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
