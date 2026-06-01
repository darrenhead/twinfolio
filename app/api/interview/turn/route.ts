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
import { nanoid } from "nanoid";
import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  streamText,
  type UIMessage,
} from "ai";
import {
  getChatModel,
  hasOpenRouter,
  openrouterProviderOptions,
} from "@/lib/ai/openrouter";
import { isAdminRequest } from "@/lib/auth/admin";
import { isSameOrigin } from "@/lib/auth/same-origin";
import { config } from "@/lib/config";
import { buildInterviewerPrompt } from "@/lib/interview/prompts";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Shape of the JSON body the interview client POSTs each turn. */
interface TurnRequestBody {
  /** Full conversation so far, in AI SDK UIMessage form. */
  messages?: UIMessage[];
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

  // The interviewer persona (text variant — `spoken:false` allows a short ack
  // plus a single question per turn). Reads config.persona server-side.
  const system = buildInterviewerPrompt({ spoken: false });

  // ── Real path: stream the next question from the model via OpenRouter ────────
  if (hasOpenRouter()) {
    const result = streamText({
      // Empty textModel ("" from config default) → undefined → models.default.
      model: getChatModel(config.interview.textModel || undefined),
      system,
      messages: await convertToModelMessages(messages),
      providerOptions: openrouterProviderOptions(),
    });
    return result.toUIMessageStreamResponse();
  }

  // ── Demo path: no model key — stream a single canned opener so the page still
  //    demonstrates the interview flow without an OPENROUTER_API_KEY. ───────────
  const stream = createUIMessageStream<UIMessage>({
    execute: ({ writer }) => {
      const id = nanoid();
      const lines = [
        `Hi — I'm ${config.persona.name}'s AI twin, and this is the self-interview. `,
        "I'm running in **demo mode** right now: no model key is connected, so this is a canned opener rather than a real, adaptive interview. ",
        "Add an `OPENROUTER_API_KEY` to `.env.local` and reload to bring me to life. ",
        "To kick things off for real once I'm connected: what's a piece of work you're proud of, and what made it matter?",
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

  return createUIMessageStreamResponse({ stream });
}
