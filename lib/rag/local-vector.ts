// ─────────────────────────────────────────────────────────────────────────────
// local-vector.ts — the "lightning fast, no DB" RAG backend.
//
// At chat time it embeds the query once (~150–400ms) and runs an in-memory
// cosine-similarity top-K over the vectors index (loaded + cached by the storage
// layer — Blob in prod, file in dev). No LLM in the retrieval path, so sub-1s.
// ─────────────────────────────────────────────────────────────────────────────
import { config } from "@/lib/config";
import { hasOpenRouter } from "@/lib/ai/openrouter";
import { type RagBackend, type RagChunk } from "@/lib/rag/types";
import { embedQuery } from "@/lib/rag/embeddings";
import { loadVectors } from "@/lib/rag/vectors-file";

function l2norm(v: number[]): number {
  let s = 0;
  for (let i = 0; i < v.length; i++) s += v[i] * v[i];
  return Math.sqrt(s) || 1;
}

function dot(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  let s = 0;
  for (let i = 0; i < n; i++) s += a[i] * b[i];
  return s;
}

/**
 * Local embeddings backend. `ready` is optimistic (an OpenRouter key is present
 * — the same key powers chat + embeddings); retrieve() returns [] gracefully
 * when the index is empty/unavailable.
 */
export class LocalVectorBackend implements RagBackend {
  readonly ready: boolean;

  constructor() {
    this.ready = hasOpenRouter();
  }

  async retrieve(query: string, opts?: { topK?: number }): Promise<RagChunk[]> {
    if (!this.ready) return [];

    const data = await loadVectors();
    if (!data || data.chunks.length === 0) return [];

    let q: number[];
    try {
      q = await embedQuery(query);
    } catch (err) {
      console.error("[rag/local-vector] query embed failed:", err);
      return [];
    }
    if (q.length === 0) return [];
    const qn = l2norm(q);

    const scored = data.chunks.map((chunk) => ({
      chunk,
      score: dot(chunk.vector, q) / (l2norm(chunk.vector) * qn),
    }));
    scored.sort((a, b) => b.score - a.score);

    const topK = opts?.topK ?? config.rag.topK;
    return scored
      .slice(0, topK)
      .filter((s) => s.score > 0)
      .map((s) => ({
        id: s.chunk.id,
        sourceName: s.chunk.source,
        content: s.chunk.text,
        similarity: s.score,
      }));
  }
}
