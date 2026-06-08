import { NextResponse } from "next/server";

import { isAdminRequest } from "@/lib/auth/admin";
import { isSameOrigin } from "@/lib/auth/same-origin";
import {
  canWriteEnv,
  removeEnvLocalKeys,
  setEnvLocalKeys,
  PROD_WRITE_REFUSAL,
} from "@/lib/keys/env-file";

const ENV_BY_PROVIDER: Record<string, string> = {
  openrouter: "OPENROUTER_API_KEY",
  gemini: "GEMINI_API_KEY",
  // Not a provider API key — the admin password that gates the deployed /admin.
  admin: "ADMIN_TOKEN",
};

// Writes the filesystem + reads process.env — server-only.
export const runtime = "nodejs";

type SaveKeysBody = {
  openrouter?: string;
  gemini?: string;
  // The admin password (ADMIN_TOKEN) — gates the deployed /admin, not a provider key.
  admin?: string;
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
  if (typeof body.admin === "string" && body.admin.trim()) {
    updates.ADMIN_TOKEN = body.admin.trim();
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

/**
 * DELETE /api/keys — revoke a saved provider key by removing it from
 * `.env.local` (admin-gated, same-origin, dev-only). Body: { provider }.
 * In production keys live in host env vars, so this refuses there.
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
      { error: PROD_WRITE_REFUSAL, message: "Remove the key from your host's environment variables instead." },
      { status: 400 },
    );
  }

  let body: { provider?: string };
  try {
    body = (await req.json()) as { provider?: string };
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const envName = ENV_BY_PROVIDER[body.provider ?? ""];
  if (!envName) {
    return NextResponse.json({ error: "unknown_provider" }, { status: 400 });
  }

  try {
    removeEnvLocalKeys([envName]);
  } catch (err) {
    return NextResponse.json(
      { error: "write_failed", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    note: "Removed from .env.local. A brief dev-server env reload clears it from the running app.",
  });
}
