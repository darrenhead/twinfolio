import type { RagBackend, RagChunk } from "@/lib/rag/types";

/**
 * The keyless RAG backend. Retrieves nothing — the chat answers from persona
 * only, with no citations. Selected when config.rag.backend === "none" (or as
 * the safe fallback). Never throws.
 */
export class NoneBackend implements RagBackend {
  readonly ready = false;

  async retrieve(): Promise<RagChunk[]> {
    return [];
  }
}
