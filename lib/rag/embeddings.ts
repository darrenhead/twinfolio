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
 * Embed documents for indexing. `embedMany` batches, retries, and guarantees the
 * output order + length match the input — so no per-item realignment is needed.
 */
export async function embedDocuments(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const { embeddings } = await embedMany({
    model: embeddingModel(),
    values: texts,
    maxParallelCalls: 4,
  });
  return embeddings;
}

/** Embed a single query for retrieval. */
export async function embedQuery(text: string): Promise<number[]> {
  const { embedding } = await embed({ model: embeddingModel(), value: text });
  return embedding;
}
