// ─────────────────────────────────────────────────────────────────────────────
// local-index.ts — build the local embeddings index (SERVER-ONLY).
//
// Reads every corpus doc (bundled + Blob via corpus-store), chunks them, embeds
// each chunk, and persists the vectors (Blob in prod, file in dev). Always a
// full rebuild — portfolio corpora are small, so this stays simple + correct.
// ─────────────────────────────────────────────────────────────────────────────
import { config } from "@/lib/config";
import { chunkDocument } from "@/lib/rag/chunk";
import { readCorpusDocs } from "@/lib/rag/corpus-store";
import { DEFAULT_EMBED_MODEL, EMBED_DIM, embedDocuments } from "@/lib/rag/embeddings";
import { saveVectors, type VectorChunk, type VectorsFile } from "@/lib/rag/vectors-file";

/** Round to 6 decimals to keep the JSON compact without hurting cosine accuracy. */
const round6 = (x: number) => Math.round(x * 1e6) / 1e6;

export type LocalIndexResult = {
  fileCount: number;
  chunkCount: number;
  bytes: number;
  where: "blob" | "fs";
};

/**
 * Rebuild the local vectors index from the corpus. Returns a small summary for
 * the caller (admin / CLI) to surface.
 */
export async function buildLocalIndex(): Promise<LocalIndexResult> {
  const docs = await readCorpusDocs();
  const chunks = docs.flatMap((d) => chunkDocument(d.text, d.name));
  const vectors = await embedDocuments(chunks.map((c) => c.text));

  const vectorChunks: VectorChunk[] = chunks.map((c, i) => ({
    id: `${c.source}#${c.index}`,
    source: c.source,
    text: c.text,
    vector: (vectors[i] ?? []).map(round6),
  }));

  const data: VectorsFile = {
    model: config.rag.embeddingModel?.trim() || DEFAULT_EMBED_MODEL,
    dim: EMBED_DIM,
    builtAt: new Date().toISOString(),
    chunks: vectorChunks,
  };

  const { where } = await saveVectors(data);

  return {
    fileCount: docs.length,
    chunkCount: vectorChunks.length,
    bytes: Buffer.byteLength(JSON.stringify(data)),
    where,
  };
}
