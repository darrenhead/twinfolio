import { NextResponse } from "next/server";

import { isAdminRequest } from "@/lib/auth/admin";
import { isSameOrigin } from "@/lib/auth/same-origin";
import { canWriteEnv, setEnvLocalKeys, PROD_WRITE_REFUSAL } from "@/lib/keys/env-file";

// Writes the filesystem + reads process.env — server-only.
export const runtime = "nodejs";

type SaveKeysBody = {
  openrouter?: string;
  gemini?: string;
};

/**
 * POST /api/keys — save provider keys to `.env.local` (admin-gated, dev-only).
 *
 * Keys are secrets, so they go to the gitignored `.env.local`, never to
 * twinfolio.json. In production the filesystem is read-only, so this refuses
 * and instructs the owner to set host env vars instead. Never logs key values.
 */
export async function POST(req: Request) {
  if (!isAdminRequest(req)) {
    return NextResponse.json({ error: "admin_locked" }, { status: 401 });
  }
  if (!isSameOrigin(req)) {
    return NextResponse.json({ error: "bad_origin" }, { status: 403 });
  }

  if (!canWriteEnv()) {
    return NextResponse.json({ error: PROD_WRITE_REFUSAL }, { status: 400 });
  }

  let body: SaveKeysBody;
  try {
    body = (await req.json()) as SaveKeysBody;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const updates: Record<string, string> = {};
  if (typeof body.openrouter === "string" && body.openrouter.trim()) {
    updates.OPENROUTER_API_KEY = body.openrouter.trim();
  }
  if (typeof body.gemini === "string" && body.gemini.trim()) {
    updates.GEMINI_API_KEY = body.gemini.trim();
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "no_keys_provided" }, { status: 400 });
  }

  try {
    setEnvLocalKeys(updates);
  } catch (err) {
    return NextResponse.json(
      { error: "write_failed", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    note: "Saved to .env.local. A brief dev-server env reload may be needed before the key is live.",
  });
}
