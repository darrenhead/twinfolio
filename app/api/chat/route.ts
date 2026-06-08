import { cookies } from "next/headers";
import { nanoid } from "nanoid";
import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  streamText,
  type UIMessage,
} from "ai";
import {
  MAX_OUTPUT_TOKENS,
  getChatModel,
  hasOpenRouter,
  openrouterProviderOptions,
} from "@/lib/ai/openrouter";
import { buildSystemPrompt, formatContextBlock } from "@/lib/ai/system-prompt";
import { isAdminRequest } from "@/lib/auth/admin";
import { config } from "@/lib/config";
import { LOCALE_COOKIE, localeEnglishName } from "@/lib/i18n/config";
import { getRagBackend } from "@/lib/rag";
import type { RagChunk } from "@/lib/types";
import {
  adjust,
  checkAndCharge,
  estimateTokenCost,
} from "@/lib/usage/meter";

export const runtime = "nodejs";
export const maxDuration = 60;

const VISITOR_COOKIE = "tw_v";

/** Pull the most recent user message's plain text out of its parts. */
function lastUserText(messages: UIMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.role !== "user") continue;
    const text = m.parts
      .map((p) => (p.type === "text" ? p.text : ""))
      .join(" ")
      .trim();
    if (text) return text;
  }
  return "";
}

export async function POST(req: Request): Promise<Response> {
  let body: {
    messages?: UIMessage[];
    projectSlug?: string;
    // Owner-only DRAFT persona from the onboarding preview iframe. Ignored
    // entirely for non-owners (prompt-injection guard).
    previewPersona?: {
      name?: unknown;
      role?: unknown;
      positioning?: unknown;
      guardrails?: unknown;
    };
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const messages = body.messages ?? [];
  // Project-scoped chat: when a slug is supplied, ground the twin in that project.
  const project = body.projectSlug
    ? config.projects.find((p) => p.slug === body.projectSlug)
    : undefined;

  // ── Visitor key (cookie) + IP ──────────────────────────────────────────────
  const cookieStore = await cookies();
  const existingKey = cookieStore.get(VISITOR_COOKIE)?.value;
  const visitorKey: string = existingKey ?? nanoid();
  const setVisitorCookie: string | null = existingKey ? null : visitorKey;
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;

  // ── Owner gate ───────────────────────────────────────────────────────────────
  // Computed once: drives both metering (owner is unmetered) and whether the
  // DRAFT preview persona is honored. A public visitor is never the owner, so
  // their previewPersona is ignored below — they cannot override the persona.
  const isOwner = isAdminRequest(req);

  // ── Usage metering ──────────────────────────────────────────────────────────
  const userText = lastUserText(messages);
  const estimatedTokens = estimateTokenCost(userText);
  const charge = await checkAndCharge({
    visitorKey,
    ip,
    userEmail: null,
    isOwner,
    estimatedTokens,
  });
  if (charge.blocked) {
    return Response.json(
      { error: charge.reason, resetAt: charge.resetAt },
      { status: 429 },
    );
  }

  // ── DRAFT persona override (owner-only) ──────────────────────────────────────
  // The onboarding preview iframe posts an in-progress persona so the owner can
  // see their twin react before committing. Honor it ONLY for the authenticated
  // owner, and ONLY when a real `name` string is present — otherwise ignore the
  // whole override (a public visitor hitting /?preview=1 can never reach here).
  // Computed BEFORE retrieval: an active override means we must NOT ground on the
  // shipped example corpus (it belongs to the example owner, not the draft).
  const preview = body.previewPersona;
  const personaOverride =
    isOwner && preview && typeof preview.name === "string"
      ? {
          name: preview.name,
          role: typeof preview.role === "string" ? preview.role : "",
          positioning:
            typeof preview.positioning === "string" ? preview.positioning : "",
          guardrails:
            typeof preview.guardrails === "string" ? preview.guardrails : "",
        }
      : undefined;

  // ── Retrieve grounding (degrade-safe) ────────────────────────────────────────
  // Skip retrieval entirely under an active DRAFT preview: grounding on the
  // on-disk example corpus would make the onboarding twin answer as the example
  // owner and cite their sources. The draft answers from persona/voice only.
  // Public visitors and the saved site never have an override, so they retrieve
  // as normal.
  const ragQuery = project ? `${project.name}: ${userText}` : userText;
  const chunks: RagChunk[] = personaOverride
    ? []
    : await getRagBackend()
        .retrieve(ragQuery)
        .catch(() => []);
  // Privacy: when sources are hidden, the twin still grounds in the corpus but
  // emits no [N] markers (prompt) and no citation receipts (stream, below).
  const showSources = config.site.showSources;
  // The visitor's UI language is the fallback reply language; the twin still
  // mirrors whatever language they actually type in.
  const localeName = localeEnglishName(cookieStore.get(LOCALE_COOKIE)?.value ?? "en");

  const system = buildSystemPrompt(formatContextBlock(chunks), project, {
    cite: showSources,
    localeName,
    persona: personaOverride,
  });

  const live = hasOpenRouter();

  const stream = createUIMessageStream<UIMessage>({
    execute: async ({ writer }) => {
      // Emit citations FIRST so the UI can render the source strip immediately —
      // unless the owner has hidden sources for privacy.
      if (showSources) {
        chunks.forEach((chunk, i) => {
          writer.write({
            type: "data-citation",
            id: chunk.id,
            data: {
              n: i + 1,
              sourceName: chunk.sourceName,
              snippet: chunk.content.slice(0, 400),
              similarity: chunk.similarity,
            },
          });
        });
      }

      if (live) {
        // ── Real path: stream from the model via OpenRouter ──────────────────
        const result = streamText({
          model: getChatModel(),
          system,
          messages: await convertToModelMessages(messages),
          maxOutputTokens: MAX_OUTPUT_TOKENS,
          providerOptions: openrouterProviderOptions(),
          onFinish: ({ totalUsage }) => {
            // Reconcile the pre-charged estimate against real token usage.
            // Fire-and-forget: the store write must not block stream teardown,
            // and it never rejects (the store fails open internally).
            const actual = totalUsage?.totalTokens;
            if (typeof actual === "number" && Number.isFinite(actual)) {
              void adjust({ visitorKey, delta: actual - estimatedTokens });
            }
          },
          onError: () => {
            // Refund the estimate on a model error so a flaky turn doesn't
            // permanently eat the owner's budget.
            void adjust({ visitorKey, delta: -estimatedTokens });
          },
          onAbort: () => {
            // User hit Stop — refund the estimate (aborts route through onAbort,
            // not onError, in AI SDK v6).
            void adjust({ visitorKey, delta: -estimatedTokens });
          },
        });
        writer.merge(result.toUIMessageStream({ sendStart: false }));
        return;
      }

      // ── Demo path: stream a friendly canned reply (no key needed) ───────────
      const id = nanoid();
      const sourceLine =
        chunks.length > 0
          ? `I also found ${chunks.length} relevant source${chunks.length === 1 ? "" : "s"} in the RAG corpus for your question — you'd see those cited once a model key is connected.`
          : `RAG found no matching sources for that question yet (the retrieval index may be empty or not built), so there's nothing to cite right now.`;

      const lines = [
        "Hey — thanks for trying the chat! ",
        "I'm running in **demo mode** right now: no model key is connected, so this is a canned reply rather than a real, grounded answer. ",
        "To bring me to life, add an `OPENROUTER_API_KEY` to `.env.local` and reload — that one key powers both chat and the local memory index. ",
        sourceLine,
      ];

      writer.write({ type: "text-start", id });
      for (const delta of lines) {
        writer.write({ type: "text-delta", id, delta });
      }
      writer.write({ type: "text-end", id });
    },
    onError: (error) =>
      error instanceof Error ? error.message : "Something went wrong.",
  });

  const headers = new Headers();
  if (setVisitorCookie) {
    headers.append(
      "Set-Cookie",
      `${VISITOR_COOKIE}=${setVisitorCookie}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 365}`,
    );
  }

  return createUIMessageStreamResponse({ stream, headers });
}
