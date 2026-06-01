// ─────────────────────────────────────────────────────────────────────────────
// embeddings.ts — Gemini embeddings for the local vector backend (SERVER-ONLY).
//
// gemini-embedding-001 at 768 dims. Documents are embedded with task type
// RETRIEVAL_DOCUMENT (at index time) and queries with RETRIEVAL_QUERY (at chat
// time) — matching task types materially improve retrieval quality.
// ─────────────────────────────────────────────────────────────────────────────
import { GoogleGenAI } from "@google/genai";

import { config } from "@/lib/config";
import { resolveGeminiApiKey } from "@/lib/rag/types";

/** Output dimensionality. 768 keeps the vectors file small; cosine is normalized. */
export const EMBED_DIM = 768;
export const DEFAULT_EMBED_MODEL = "gemini-embedding-001";
const DOC_BATCH = 100;

function embedModel(): string {
  return config.rag.embeddingModel?.trim() || DEFAULT_EMBED_MODEL;
}

function readValues(res: { embeddings?: { values?: number[] }[] }): number[][] {
  return (res.embeddings ?? []).map((e) => e.values ?? []);
}

/**
 * Embed documents (RETRIEVAL_DOCUMENT) for indexing. Batches and degrades to
 * per-item if the provider ever returns a mismatched count.
 */
export async function embedDocuments(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const ai = new GoogleGenAI({ apiKey: resolveGeminiApiKey() });
  const out: number[][] = [];

  for (let i = 0; i < texts.length; i += DOC_BATCH) {
    const batch = texts.slice(i, i + DOC_BATCH);
    const res = await ai.models.embedContent({
      model: embedModel(),
      contents: batch,
      config: { taskType: "RETRIEVAL_DOCUMENT", outputDimensionality: EMBED_DIM },
    });
    const vecs = readValues(res);
    if (vecs.length === batch.length) {
      out.push(...vecs);
    } else {
      // Fallback: embed one at a time so indices stay aligned.
      for (const text of batch) {
        const one = await ai.models.embedContent({
          model: embedModel(),
          contents: text,
          config: { taskType: "RETRIEVAL_DOCUMENT", outputDimensionality: EMBED_DIM },
        });
        out.push(readValues(one)[0] ?? []);
      }
    }
  }
  return out;
}

/** Embed a single query (RETRIEVAL_QUERY) for retrieval. */
export async function embedQuery(text: string): Promise<number[]> {
  const ai = new GoogleGenAI({ apiKey: resolveGeminiApiKey() });
  const res = await ai.models.embedContent({
    model: embedModel(),
    contents: text,
    config: { taskType: "RETRIEVAL_QUERY", outputDimensionality: EMBED_DIM },
  });
  return readValues(res)[0] ?? [];
}
