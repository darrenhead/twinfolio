import type { RagChunk } from "@/lib/types";

export type { RagChunk } from "@/lib/types";

/**
 * A RagBackend retrieves grounding passages for a query. The default
 * FileSearchBackend uses Gemini File Search (managed, no vector DB). The
 * NoneBackend returns [] (chat answers from persona only). A future
 * PgVectorBackend can be added for users who want to own their vectors.
 */
export interface RagBackend {
  retrieve(query: string, opts?: { topK?: number }): Promise<RagChunk[]>;
  /** Whether this backend is configured well enough to retrieve. */
  readonly ready: boolean;
}

/**
 * The native @google/genai SDK reads GEMINI_API_KEY / GOOGLE_API_KEY, but many
 * AI-SDK setups use GOOGLE_GENERATIVE_AI_API_KEY. Reconcile all three so the
 * template works whichever the user set.
 */
export function resolveGeminiApiKey(): string | undefined {
  return (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
    undefined
  );
}
