// ─────────────────────────────────────────────────────────────────────────────
// embeddings.ts — OpenRouter text embeddings for the local vector backend
// (SERVER-ONLY).
//
// openai/text-embedding-3-small at 1536 dims, via the AI SDK
// (@openrouter/ai-sdk-provider) — the SAME OpenRouter key that powers chat, so
// the local backend no longer needs a separate Gemini key.
//
// NOTE vs the old Gemini path: OpenRouter embeddings use ONE symmetric vector
// space — there is no RETRIEVAL_DOCUMENT / RETRIEVAL_QUERY task-type split, and
// the SDK doesn't send a `dimensions` param, so EMBED_DIM MUST equal the model's
// native output size. Changing the model means changing EMBED_DIM + re-indexing.
// ─────────────────────────────────────────────────────────────────────────────
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { embed, embedMany } from "ai";

import { config } from "@/lib/config";

/** Native output dim of the default model. Changing the model changes this. */
export const EMBED_DIM = 1536;
export const DEFAULT_EMBED_MODEL = "openai/text-embedding-3-small";

/**
 * Resolve the embedding model id. Only an OpenRouter-style id (`provider/model`)
 * is honoured — anything else (e.g. a stale "gemini-embedding-001" left in
 * twinfolio.json or the config default) is ignored in favour of the default, so
 * we never send a non-OpenRouter id to the endpoint AND the vectors file gets
 * stamped with the model we actually used.
 */
export function resolveEmbedModel(): string {
  const v = config.rag.embeddingModel?.trim();
  return v && v.includes("/") ? v : DEFAULT_EMBED_MODEL;
}

function embeddingModel() {
  const openrouter = createOpenRouter({
    apiKey: process.env.OPENROUTER_API_KEY ?? "",
    headers: {
      "HTTP-Referer": config.site.url,
      "X-Title": config.site.name,
    },
  });
  return openrouter.textEmbeddingModel(resolveEmbedModel());
}

/**
 * Hard per-input ceiling, in characters. text-embedding-3-small rejects inputs
 * over 8192 tokens; at a conservative ~3 chars/token this stays safely under
 * that. The chunker targets ~1.4K chars, so in practice this never fires — it
 * is the last line of defence so ONE oversized input (a pathological PDF
 * extract, a future chunker regression) degrades to a truncated embedding
 * instead of an HTTP 400 that kills the entire index build.
 */
const MAX_EMBED_CHARS = 20_000;

/**
 * Per-REQUEST budget, in characters. The embeddings endpoint also caps the
 * whole request at 300K tokens; the OpenRouter model reports no
 * `maxEmbeddingsPerCall`, so `embedMany` would otherwise send EVERY chunk in
 * one request — a book-sized corpus (the 300K-token cap is ~1.2MB of text)
 * fails outright. 600K chars ≈ 150–200K tokens: comfortably under the cap
 * even for dense text, while still indexing a whole portfolio in 1–3 calls.
 */
const MAX_REQUEST_CHARS = 600_000;

/**
 * Group values into batches whose total size stays under
 * {@link MAX_REQUEST_CHARS}, preserving order. Exported for tests.
 */
export function batchByChars(values: string[], maxChars = MAX_REQUEST_CHARS): string[][] {
  const batches: string[][] = [];
  let current: string[] = [];
  let chars = 0;
  for (const v of values) {
    if (current.length > 0 && chars + v.length > maxChars) {
      batches.push(current);
      current = [];
      chars = 0;
    }
    current.push(v);
    chars += v.length;
  }
  if (current.length > 0) batches.push(current);
  return batches;
}

/**
 * Embed documents for indexing. Within a batch, `embedMany` retries and
 * guarantees output order + length match the input; batches are sequential and
 * concatenated in order, so no per-item realignment is ever needed.
 *
 * Two caps are enforced here (both verified the hard way against a real
 * book-plus-patents corpus): inputs beyond {@link MAX_EMBED_CHARS} are clamped
 * with a warning, and the value list is split so no single request exceeds
 * {@link MAX_REQUEST_CHARS}.
 */
export async function embedDocuments(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const values = texts.map((t, i) => {
    if (t.length <= MAX_EMBED_CHARS) return t;
    console.warn(
      `[embeddings] input ${i} is ${t.length} chars — clamping to ${MAX_EMBED_CHARS} (the chunker should have split this)`,
    );
    return t.slice(0, MAX_EMBED_CHARS);
  });

  const out: number[][] = [];
  for (const batch of batchByChars(values)) {
    const { embeddings } = await embedMany({
      model: embeddingModel(),
      values: batch,
      maxParallelCalls: 4,
    });
    out.push(...embeddings);
  }
  return out;
}

/** Embed a single query for retrieval. */
export async function embedQuery(text: string): Promise<number[]> {
  const { embedding } = await embed({ model: embeddingModel(), value: text });
  return embedding;
}
