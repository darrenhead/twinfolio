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

/**
 * MIME type for a corpus file, by extension. REQUIRED on every
 * `uploadToFileSearchStore` call: the SDK cannot infer the type for `.md`/`.mdx`
 * and THROWS ("Can not determine mimeType") otherwise — which silently leaves
 * the File Search store empty. Always pass this in the upload config.
 */
export function mimeTypeForPath(path: string): string {
  const dot = path.lastIndexOf(".");
  const ext = dot >= 0 ? path.slice(dot).toLowerCase() : "";
  switch (ext) {
    case ".md":
    case ".mdx":
    case ".markdown":
      return "text/markdown";
    case ".pdf":
      return "application/pdf";
    case ".html":
    case ".htm":
      return "text/html";
    case ".txt":
    default:
      return "text/plain";
  }
}
