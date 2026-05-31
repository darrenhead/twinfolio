import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

import { isAdminRequest } from "@/lib/auth/admin";

// Makes outbound provider calls — server-only.
export const runtime = "nodejs";
export const maxDuration = 30;

type TestKeyBody = {
  provider?: "openrouter" | "gemini";
  key?: string;
};

/** Validate an OpenRouter key live, without saving it. */
async function testOpenRouter(key: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch("https://openrouter.ai/api/v1/key", {
      headers: { Authorization: `Bearer ${key}` },
    });
    if (res.ok) return { ok: true };
    if (res.status === 401) return { ok: false, error: "Invalid key" };
    return { ok: false, error: `OpenRouter rejected the key (HTTP ${res.status}).` };
  } catch {
    return { ok: false, error: "Couldn't reach OpenRouter — check your connection and try again." };
  }
}

/** Validate a Gemini key live, without saving it (minimal models.list call). */
async function testGemini(key: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const ai = new GoogleGenAI({ apiKey: key });
    const pager = await ai.models.list();
    // Touch the first page so an auth failure surfaces here rather than lazily.
    for await (const _model of pager) {
      void _model;
      break;
    }
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const looksAuth = /api key|unauthorized|permission|invalid|401|403/i.test(message);
    return {
      ok: false,
      error: looksAuth
        ? "Invalid key"
        : "Gemini rejected the key — double-check it at aistudio.google.com/apikey.",
    };
  }
}

/**
 * POST /api/keys/test — validate a provider key live WITHOUT saving it
 * (admin-gated). Returns { ok } / { ok:false, error }. Never logs the key.
 */
export async function POST(req: Request) {
  if (!isAdminRequest(req)) {
    return NextResponse.json({ error: "admin_locked" }, { status: 401 });
  }

  let body: TestKeyBody;
  try {
    body = (await req.json()) as TestKeyBody;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const key = typeof body.key === "string" ? body.key.trim() : "";
  if (!key) {
    return NextResponse.json({ ok: false, error: "Enter a key to test." }, { status: 400 });
  }

  if (body.provider === "openrouter") {
    return NextResponse.json(await testOpenRouter(key));
  }
  if (body.provider === "gemini") {
    return NextResponse.json(await testGemini(key));
  }

  return NextResponse.json({ ok: false, error: "Unknown provider." }, { status: 400 });
}
