import { config } from "@/lib/config";
import type { RagBackend } from "@/lib/rag/types";
import { FileSearchBackend } from "@/lib/rag/file-search";
import { LocalVectorBackend } from "@/lib/rag/local-vector";
import { NoneBackend } from "@/lib/rag/none";

/**
 * Factory: pick the RAG backend from config.rag.backend. Defaults to the
 * keyless NoneBackend for any unrecognized value so retrieval never throws.
 */
export function getRagBackend(): RagBackend {
  switch (config.rag.backend) {
    case "local":
      return new LocalVectorBackend();
    case "filesearch":
      return new FileSearchBackend();
    case "none":
      return new NoneBackend();
    default:
      return new NoneBackend();
  }
}
