import { NextResponse } from "next/server";

import { isAdminRequest } from "@/lib/auth/admin";
import { isSameOrigin } from "@/lib/auth/same-origin";
import { readEnvLocal } from "@/lib/keys/env-file";
import { resolveGeminiApiKey } from "@/lib/rag/types";

// Reads `.env.local` from the filesystem — server-only.
export const runtime = "nodejs";

/**
 * GET /api/keys/values — return the owner's locally-saved env values so the
 * Go-live checklist can offer "copy value → paste into Vercel" buttons.
 *
 * LOCAL DEV ONLY, and triple-gated like the sibling /api/keys routes:
 * admin-gated + same-origin (Sec-Fetch-Site). In production the route pretends
 * not to exist (404) — deployed secrets live in host env vars and must never
 * be readable over HTTP. Values are returned to the owner's own browser only
 * and are NEVER logged.
 */
export async function GET(req: Request) {
  // Production: 404, full stop — there is no deployed use for this endpoint.
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  if (!isAdminRequest(req)) {
    return NextResponse.json({ error: "admin_locked" }, { status: 401 });
  }
  if (!isSameOrigin(req)) {
    return NextResponse.json({ error: "bad_origin" }, { status: 403 });
  }

  // Prefer the live process.env (POST /api/keys sets it the moment a key is
  // saved), falling back to .env.local for values the dev server hasn't
  // reloaded yet. Only the vars the Vercel hand-off needs are surfaced.
  const fromFile = readEnvLocal();
  const pick = (name: string): string => {
    const live = process.env[name];
    return live && live.trim() ? live : (fromFile[name] ?? "");
  };

  const values: Record<string, string> = {};
  for (const name of [
    "ADMIN_TOKEN",
    "OPENROUTER_API_KEY",
    "GEMINI_API_KEY",
    "GEMINI_FILE_SEARCH_STORE_NAME",
    "NEXT_PUBLIC_SITE_URL",
  ]) {
    const value = pick(name);
    if (value) values[name] = value;
  }
  // The Gemini key may live under an alias (GOOGLE_API_KEY, …) — surface it
  // under the canonical name Vercel should receive.
  if (!values.GEMINI_API_KEY) {
    const gemini =
      resolveGeminiApiKey() ||
      fromFile.GOOGLE_API_KEY ||
      fromFile.GOOGLE_GENERATIVE_AI_API_KEY ||
      "";
    if (gemini) values.GEMINI_API_KEY = gemini;
  }

  return NextResponse.json(
    { ok: true, values },
    { headers: { "Cache-Control": "no-store" } },
  );
}
