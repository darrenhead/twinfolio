import { NextResponse } from "next/server";

import { isAdminRequest } from "@/lib/auth/admin";
import { isSameOrigin } from "@/lib/auth/same-origin";
import { importUrlToCorpus } from "@/lib/corpus/fetch-url";

// Fetches a web page and saves a cleaned text note into the corpus. Server-only;
// the SSRF-guarded fetch + extract + save logic lives in lib/corpus/fetch-url so
// the admin importer and the interview `read_url` tool share exactly one path.
export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: Request) {
  if (!isAdminRequest(req)) {
    return NextResponse.json({ error: "admin_locked" }, { status: 401 });
  }
  if (!isSameOrigin(req)) {
    return NextResponse.json({ error: "bad_origin" }, { status: 403 });
  }

  let body: { url?: string };
  try {
    body = (await req.json()) as { url?: string };
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const result = await importUrlToCorpus(typeof body.url === "string" ? body.url : "");
  if (!result.ok) {
    return NextResponse.json({ error: result.error, message: result.message }, { status: result.status });
  }
  return NextResponse.json({ ok: true, name: result.name, title: result.title, excerpt: result.excerpt });
}
