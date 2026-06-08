import { NextResponse } from "next/server";
import { GoogleGenAI, Modality } from "@google/genai";

import { isAdminRequest } from "@/lib/auth/admin";
import { isSameOrigin } from "@/lib/auth/same-origin";
import { config } from "@/lib/config";
import { buildInterviewerPrompt } from "@/lib/interview/prompts";
import { isValidLanguageCode, languageNameForCode } from "@/lib/interview/languages";
import { END_INTERVIEW_TOOL, type EphemeralTokenResponse } from "@/lib/interview/types";
import { READ_URL_TOOL } from "@/lib/interview/live-tools";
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
  // Optional project scope (from `/interview?project=<slug>`); validated below.
  let requestedScopeSlug = "";
  // Optional owner-supplied DRAFT identity (onboarding wizard); validated below.
  let requestedPersona: { name?: unknown; role?: unknown; positioning?: unknown } | undefined;
  try {
    const reqBody = (await req.json()) as {
      language?: string;
      projectScope?: { slug?: string; name?: string };
      persona?: { name?: unknown; role?: unknown; positioning?: unknown };
    };
    if (typeof reqBody?.language === "string") requestedLanguage = reqBody.language.trim();
    if (typeof reqBody?.projectScope?.slug === "string") {
      requestedScopeSlug = reqBody.projectScope.slug.trim();
    }
    if (reqBody?.persona && typeof reqBody.persona === "object") {
      requestedPersona = reqBody.persona;
    }
  } catch {
    /* no/invalid body — fall back to config */
  }
  const candidate = requestedLanguage || config.interview.voiceLanguage?.trim() || "";
  const language = isValidLanguageCode(candidate) ? candidate : "";
  // Validate the slug against config.projects and use the CONFIG name (never the
  // client's) so the prompt label is always a trusted value. Unknown → unscoped.
  const scopedProject = requestedScopeSlug
    ? config.projects.find((p) => p.slug === requestedScopeSlug)
    : undefined;
  // String-validate the owner's draft identity: honor it only when `name` is a
  // non-empty string (role/positioning coerce to "" → the prompt builder falls
  // back to config.persona per field). So the voice interview, like the text
  // one, asks about the real new owner rather than the shipped example.
  const draftPersona =
    typeof requestedPersona?.name === "string" && requestedPersona.name.trim().length > 0
      ? {
          name: requestedPersona.name,
          role: typeof requestedPersona.role === "string" ? requestedPersona.role : "",
          positioning:
            typeof requestedPersona.positioning === "string" ? requestedPersona.positioning : "",
        }
      : undefined;
  const systemInstruction = buildInterviewerPrompt({
    spoken: true,
    languageName: languageNameForCode(language),
    projectName: scopedProject?.name,
    persona: draftPersona,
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
            // Tools the twin can call: end_interview (wrap up after a sign-off)
            // and read_url (fetch a link the owner shares). The browser's Live
            // connect config declares the SAME tools (the token locks the
            // session shape, so both sides must match).
            tools: [END_INTERVIEW_TOOL, READ_URL_TOOL],
            // Sliding-window compression lifts the ~15-min audio-session cap so a
            // longer interview doesn't get truncated mid-conversation.
            contextWindowCompression: { slidingWindow: {} },
            // Emit resumption handles so the client can transparently reconnect
            // (e.g. after a GoAway) without losing the conversation.
            sessionResumption: {},
          },
        },
        // NOTE: do NOT pass `lockAdditionalFields: []` here. The empty-array
        // ("lock only the set fields") path makes @google/genai generate an
        // explicit field mask from the constraint config, and its generator
        // walks arrays/objects naïvely — emitting invalid proto paths like
        // `responseModalities.0` and `tools.0`, which the API rejects with
        // "field_mask is invalid for BidiGenerateContentSetup" (regressed in a
        // recent SDK bump). Omitting the field entirely keeps the same lock
        // semantics ("lock all set fields") WITHOUT sending a field mask, so the
        // browser still can't widen the constrained session.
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
