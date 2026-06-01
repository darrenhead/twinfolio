import { GoogleGenAI } from "@google/genai";
import { config } from "@/lib/config";
import { resolveGeminiApiKey, type RagBackend, type RagChunk } from "@/lib/rag/types";

/**
 * The default RAG backend: Gemini File Search (managed, no vector DB). Queries
 * the configured File Search store via `generateContent` with the fileSearch
 * tool and maps the returned grounding chunks into RagChunks.
 *
 * Degrade-safe: not `ready` without a key + store name, and any runtime error
 * is logged and swallowed (returns []), so chat never crashes on a RAG failure.
 */
/** File Search retrieval runs a full generateContent under the hood, so a slow
 *  or overloaded model would otherwise stall the whole chat turn. Cap it and
 *  degrade to no-context (chat still answers, just from persona) on timeout. */
const RETRIEVE_TIMEOUT_MS = 12_000;

export class FileSearchBackend implements RagBackend {
  readonly ready: boolean = Boolean(resolveGeminiApiKey() && config.rag.storeName);

  async retrieve(query: string, opts?: { topK?: number }): Promise<RagChunk[]> {
    if (!this.ready) return [];

    try {
      const ai = new GoogleGenAI({ apiKey: resolveGeminiApiKey() });
      const res = await ai.models.generateContent({
        model: config.rag.retrievalModel,
        contents: query,
        config: {
          tools: [{ fileSearch: { fileSearchStoreNames: [config.rag.storeName] } }],
          // Don't let a slow/overloaded retrieval model hang the chat.
          abortSignal: AbortSignal.timeout(RETRIEVE_TIMEOUT_MS),
          httpOptions: { timeout: RETRIEVE_TIMEOUT_MS },
        },
      });

      const chunks = res.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      return chunks
        .map((c, i) => ({
          id: `gc-${i}`,
          sourceName: c.retrievedContext?.title ?? null,
          content: c.retrievedContext?.text ?? "",
          similarity: null,
        }))
        .filter((c) => c.content.trim())
        .slice(0, opts?.topK ?? config.rag.topK);
    } catch (err) {
      console.error("[rag/file-search] retrieve failed:", err);
      return [];
    }
  }
}
