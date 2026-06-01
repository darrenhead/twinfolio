import { NextResponse } from "next/server";
import { GoogleGenAI, Modality } from "@google/genai";

import { isAdminRequest } from "@/lib/auth/admin";
import { isSameOrigin } from "@/lib/auth/same-origin";
import { config } from "@/lib/config";
import { buildInterviewerPrompt } from "@/lib/interview/prompts";
import { isValidLanguageCode, languageNameForCode } from "@/lib/interview/languages";
import type { EphemeralTokenResponse } from "@/lib/interview/types";
import { resolveGeminiApiKey } from "@/lib/rag/types";

// Mints a short-lived Gemini Live ephemeral token — server-only so the real
// Gemini key never reaches the browser.
export const runtime = "nodejs";

/** How far ahead the minted token expires (the owner's recording window). */
const TOKEN_TTL_MS = 10 * 60 * 1000;

/**
 * POST /api/interview/token — mint a single-use, short-lived Gemini Live
 * ephemeral token so the owner's browser can connect to the Live API directly
 * WITHOUT ever seeing the real Gemini API key (admin-gated, owner-only).
 *
 * The token is locked to the configured Live model, audio/transcription/voice
 * config, and the interviewer system instruction — so the browser can only open
 * the exact session we intend. The token (`tok.name`) is used as the `apiKey`
 * on a browser-side v1alpha `GoogleGenAI` client; it is never logged here.
 */
export async function POST(req: Request): Promise<NextResponse> {
  if (!isAdminRequest(req)) {
    return NextResponse.json({ error: "admin_locked" }, { status: 401 });
  }
  if (!isSameOrigin(req)) {
    return NextResponse.json({ error: "bad_origin" }, { status: 403 });
  }

  if (!config.interview.enabled || !config.interview.voiceEnabled) {
    return NextResponse.json({ error: "voice_disabled" }, { status: 400 });
  }

  const apiKey = resolveGeminiApiKey();
  if (!apiKey) {
    return NextResponse.json({ error: "gemini_key_missing" }, { status: 400 });
  }

  const model = config.interview.liveModel;
  const voiceName = config.interview.voiceName;
  // Spoken language: a per-session override from the client (validated), else
  // config. Both BCP-47; empty → the model default (English).
  let requestedLanguage = "";
  try {
    const reqBody = (await req.json()) as { language?: string };
    if (typeof reqBody?.language === "string") requestedLanguage = reqBody.language.trim();
  } catch {
    /* no/invalid body — fall back to config */
  }
  const candidate = requestedLanguage || config.interview.voiceLanguage?.trim() || "";
  const language = isValidLanguageCode(candidate) ? candidate : "";
  const systemInstruction = buildInterviewerPrompt({
    spoken: true,
    languageName: languageNameForCode(language),
  });
  const expiresAt = new Date(Date.now() + TOKEN_TTL_MS).toISOString();

  try {
    // Ephemeral tokens are a Gemini-Developer-API feature on v1alpha only.
    const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1alpha" } });

    const tok = await ai.authTokens.create({
      config: {
        uses: 1,
        expireTime: expiresAt,
        liveConnectConstraints: {
          model,
          config: {
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName } },
              ...(language ? { languageCode: language } : {}),
            },
            systemInstruction: { parts: [{ text: systemInstruction }] },
            // Sliding-window compression lifts the ~15-min audio-session cap so a
            // longer interview doesn't get truncated mid-conversation.
            contextWindowCompression: { slidingWindow: {} },
            // Emit resumption handles so the client can transparently reconnect
            // (e.g. after a GoAway) without losing the conversation.
            sessionResumption: {},
          },
        },
        // Lock the constraints above — the browser can't widen them.
        lockAdditionalFields: [],
      },
    });

    const body: EphemeralTokenResponse = {
      token: tok.name ?? "",
      model,
      voiceName,
      language,
      expiresAt,
    };
    return NextResponse.json(body);
  } catch (err) {
    // Log the real cause server-side; return a stable, scrubbed message (no
    // provider internals) to the client. The token doesn't exist on this path,
    // and the Gemini key travels in a header, so neither can leak here anyway.
    console.error("[api/interview/token] mint failed:", err);
    return NextResponse.json(
      {
        error: "token_failed",
        message: "Couldn't start a voice token — check the Gemini key and server logs.",
      },
      { status: 502 },
    );
  }
}
