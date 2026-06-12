// ─────────────────────────────────────────────────────────────────────────────
// POST /api/interview/turn — the TEXT self-interview turn endpoint.
//
// The twin INTERVIEWS the owner: each call the model reads the conversation so
// far and asks the next single, focused question (system prompt from
// buildInterviewerPrompt). This is the text counterpart to the Gemini Live voice
// mode. It is owner-only — admin-gated, same-origin enforced — so there is NO
// public visitor metering here (unlike /api/chat).
//
// Modeled on /api/chat/route.ts for the AI SDK v6 streaming idiom and the
// keyless demo fallback, but simpler: no RAG, no citations, no cost metering.
//
// Wire-up: the client points `useChat` (via DefaultChatTransport) at this route.
//   POST body:  { messages: UIMessage[] }
//   Response:   a UIMessage stream (createUIMessageStreamResponse / toUIMessageStreamResponse)
// ─────────────────────────────────────────────────────────────────────────────
import { getTranslations } from "next-intl/server";
import { nanoid } from "nanoid";
import { z } from "zod";
import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  tool,
  type UIMessage,
} from "ai";
import {
  MAX_OUTPUT_TOKENS,
  getChatModel,
  hasOpenRouter,
  openrouterProviderOptions,
} from "@/lib/ai/openrouter";
import { isAdminRequest } from "@/lib/auth/admin";
import { isSameOrigin } from "@/lib/auth/same-origin";
import { config } from "@/lib/config";
import { importUrlToCorpus } from "@/lib/corpus/fetch-url";
import { buildInterviewerPrompt } from "@/lib/interview/prompts";
import { READ_URL_TOOL_NAME } from "@/lib/interview/types";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Shape of the JSON body the interview client POSTs each turn. */
interface TurnRequestBody {
  /** Full conversation so far, in AI SDK UIMessage form. */
  messages?: UIMessage[];
  /** Optional project scope (from `/interview?project=<slug>`). The slug is
   *  validated against config.projects below; an unknown slug is ignored. */
  projectScope?: { slug?: string; name?: string };
  /** Optional owner-supplied DRAFT identity (from the onboarding wizard), so a
   *  fresh clone interviews the real new owner rather than the shipped example
   *  config.persona. Owner-gated + same-origin, so honoring it is safe. Each
   *  field is string-validated below; ignored entirely unless `name` is set. */
  persona?: { name?: unknown; role?: unknown; positioning?: unknown; guardrails?: unknown };
}

/**
 * Drive one interviewer turn. The twin reads the conversation and asks the next
 * question. Owner-only: admin gate first, then same-origin defense-in-depth.
 *
 * @param req - The incoming request; its body is `{ messages: UIMessage[] }`.
 * @returns A UIMessage-stream `Response` the client consumes with `useChat`.
 */
export async function POST(req: Request): Promise<Response> {
  // ── Owner-only gates ────────────────────────────────────────────────────────
  if (!isAdminRequest(req)) {
    return Response.json({ error: "admin_locked" }, { status: 401 });
  }
  if (!isSameOrigin(req)) {
    return Response.json({ error: "bad_origin" }, { status: 403 });
  }

  // ── Parse body ──────────────────────────────────────────────────────────────
  let body: TurnRequestBody;
  try {
    body = (await req.json()) as TurnRequestBody;
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const messages = body.messages ?? [];
  // Bound the owner-supplied conversation before forwarding it to the model.
  if (messages.length > 500) {
    return Response.json({ error: "too_many_messages" }, { status: 413 });
  }

  // Optional project scope: validate the client-supplied slug against
  // config.projects and use the CONFIG name (never the client's) in the prompt,
  // so the prompt label is always a trusted value. Unknown slug → unscoped.
  const scopedProject =
    typeof body.projectScope?.slug === "string"
      ? config.projects.find((p) => p.slug === body.projectScope?.slug)
      : undefined;

  // Optional owner-supplied DRAFT identity (onboarding wizard). String-validated
  // like /api/chat's previewPersona: only honor it when `name` is a non-empty
  // string; role/positioning coerce to "" if not strings (the prompt builder
  // then falls back to config.persona per field). Ignored otherwise.
  const draftPersona =
    typeof body.persona?.name === "string" && body.persona.name.trim().length > 0
      ? {
          name: body.persona.name,
          role: typeof body.persona.role === "string" ? body.persona.role : "",
          positioning:
            typeof body.persona.positioning === "string" ? body.persona.positioning : "",
        }
      : undefined;

  // The interviewer persona (text variant — `spoken:false` allows a short ack
  // plus a single question per turn). Reads config.persona server-side, unless
  // a valid draft identity is supplied (then it interviews about that). When a
  // valid project scope is present, the prompt focuses on that one project.
  const system = buildInterviewerPrompt({
    spoken: false,
    projectName: scopedProject?.name,
    persona: draftPersona,
  });

  // ── Real path: stream the next question from the model via OpenRouter ────────
  if (hasOpenRouter()) {
    // Our own `read_url` tool — provider-agnostic (works on any tool-capable
    // OpenRouter model). The model REQUESTS it; we fetch + clean + save the page
    // (SSRF-guarded) and hand back a title + excerpt so the twin can confirm what
    // it read and ask informed follow-ups. stopWhen lets it continue after the
    // tool result (read → confirm) within a single turn.
    const tools = {
      [READ_URL_TOOL_NAME]: tool({
        description:
          "Fetch and read the content at a web URL the owner shares (a project page, article, repo, portfolio, etc.). Call this whenever the owner gives you a link or asks you to look at one. The page is saved into their corpus. After it returns, briefly confirm what you found, then continue. Only http(s) URLs work.",
        inputSchema: z.object({
          url: z.string().describe("The absolute http(s) URL to fetch and read."),
        }),
        execute: async ({ url }) => {
          const r = await importUrlToCorpus(url);
          return r.ok
            ? { ok: true, title: r.title, summary: r.excerpt, savedToCorpus: true }
            : { ok: false, error: r.message };
        },
      }),
    };

    const result = streamText({
      // Empty textModel ("" from config default) → undefined → models.default.
      model: getChatModel(config.interview.textModel || undefined),
      system,
      messages: await convertToModelMessages(messages),
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      tools,
      stopWhen: stepCountIs(5),
      providerOptions: openrouterProviderOptions(),
    });
    return result.toUIMessageStreamResponse();
  }

  // ── Demo path: no model key — stream a single canned opener so the page still
  //    demonstrates the interview flow without an OPENROUTER_API_KEY. Localized
  //    via next-intl (owner's NEXT_LOCALE cookie), resolved BEFORE the stream
  //    starts (cookies aren't readable mid-stream). The greeting prefers the
  //    onboarding draft name so a fresh clone never opens as the example owner.
  const t = await getTranslations("interview.demo");
  const lines = [
    `${t("greeting", { name: draftPersona?.name.trim() || config.persona.name })} `,
    `${t("demoMode")} `,
    `${t("connectKey")} `,
    t("kickoff"),
  ];
  const stream = createUIMessageStream<UIMessage>({
    execute: ({ writer }) => {
      const id = nanoid();
      writer.write({ type: "text-start", id });
      for (const delta of lines) {
        writer.write({ type: "text-delta", id, delta });
      }
      writer.write({ type: "text-end", id });
    },
    onError: (error) =>
      error instanceof Error ? error.message : "Something went wrong.",
  });

  return createUIMessageStreamResponse({ stream });
}
