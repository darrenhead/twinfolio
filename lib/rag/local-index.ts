// ─────────────────────────────────────────────────────────────────────────────
// local-index.ts — build the local embeddings index (SERVER-ONLY).
//
// Reads every corpus doc (bundled + Blob via corpus-store), chunks them, embeds
// each chunk, and persists the vectors (Blob in prod, file in dev). Always a
// full rebuild — portfolio corpora are small, so this stays simple + correct.
// ─────────────────────────────────────────────────────────────────────────────
import { chunkDocument } from "@/lib/rag/chunk";
import { readCorpusDocs, readCorpusImages, readCorpusPdfs } from "@/lib/rag/corpus-store";
import { EMBED_DIM, embedDocuments, resolveEmbedModel } from "@/lib/rag/embeddings";
import { SAMPLE_SENTINEL } from "@/lib/rag/example-corpus";
import { captionImage } from "@/lib/rag/image-caption";
import { extractPdfText } from "@/lib/rag/pdf-extract";
import { saveVectors, type VectorChunk, type VectorsFile } from "@/lib/rag/vectors-file";

/** Round to 6 decimals to keep the JSON compact without hurting cosine accuracy. */
const round6 = (x: number) => Math.round(x * 1e6) / 1e6;

export type LocalIndexResult = {
  fileCount: number;
  /** How many of the indexed files were images that captioned successfully. */
  imageCount: number;
  chunkCount: number;
  bytes: number;
  where: "blob" | "fs";
};

/** One embeddable passage: text-doc chunk OR an image caption. */
type IndexInput = { id: string; source: string; text: string };

/**
 * Caption every corpus image into an embeddable passage. OpenRouter can't embed
 * images directly, so each image is captioned once by a vision chat model and the
 * CAPTION is what gets embedded (shared text space, no model swap). A caption is
 * prefixed with the file name so retrieval can still surface "which image". One
 * image failing returns no passage for it (skip+warn) — never aborts the build.
 */
async function imageInputs(): Promise<IndexInput[]> {
  const images = await readCorpusImages();
  const out: IndexInput[] = [];
  for (const img of images) {
    const caption = await captionImage(img.name, img.bytes);
    if (!caption) continue; // skip+warn already logged in captionImage
    out.push({
      id: `${img.name}#image`,
      source: img.name,
      text: `Image: ${img.name}\n\n${caption}`,
    });
  }
  return out;
}

/**
 * Text-extract every corpus PDF (via unpdf) and chunk it like a normal doc, so
 * PDFs ground on the local backend without a Gemini key. A PDF with no
 * extractable text (scanned/image-only) yields nothing (skip). Returns the count
 * of PDFs that contributed at least one chunk.
 */
async function pdfInputs(): Promise<{ inputs: IndexInput[]; fileCount: number }> {
  const pdfs = await readCorpusPdfs();
  const inputs: IndexInput[] = [];
  let fileCount = 0;
  for (const pdf of pdfs) {
    const text = await extractPdfText(pdf.bytes);
    if (!text) continue; // empty / scanned / unreadable — skip
    const chunks = chunkDocument(text, pdf.name);
    if (chunks.length === 0) continue;
    fileCount += 1;
    for (const c of chunks) {
      inputs.push({ id: `${c.source}#${c.index}`, source: c.source, text: c.text });
    }
  }
  return { inputs, fileCount };
}

/**
 * Rebuild the local vectors index from the corpus. Returns a small summary for
 * the caller (admin / CLI) to surface.
 */
export async function buildLocalIndex(): Promise<LocalIndexResult> {
  const docs = await readCorpusDocs();
  const textInputs: IndexInput[] = docs
    // Exclude shipped DEMO samples (sentinel-marked) so the example owner's bio
    // never grounds a real twin — even before it's cleared from content/ on save.
    .filter((d) => !d.text.includes(SAMPLE_SENTINEL))
    .flatMap((d) => chunkDocument(d.text, d.name))
    .map((c) => ({ id: `${c.source}#${c.index}`, source: c.source, text: c.text }));

  // Images: caption → embed the caption (same text vector space). Failures skip.
  const imageItems = await imageInputs();
  // PDFs: text-extract (unpdf) → chunk → embed as plain text. No Gemini needed.
  const { inputs: pdfItems, fileCount: pdfCount } = await pdfInputs();

  const inputs = [...textInputs, ...pdfItems, ...imageItems];
  const vectors = await embedDocuments(inputs.map((c) => c.text));

  const vectorChunks: VectorChunk[] = inputs.map((c, i) => ({
    id: c.id,
    source: c.source,
    text: c.text,
    vector: (vectors[i] ?? []).map(round6),
  }));

  const data: VectorsFile = {
    model: resolveEmbedModel(),
    dim: EMBED_DIM,
    builtAt: new Date().toISOString(),
    chunks: vectorChunks,
  };

  const { where } = await saveVectors(data);

  return {
    fileCount: docs.length + pdfCount + imageItems.length,
    imageCount: imageItems.length,
    chunkCount: vectorChunks.length,
    bytes: Buffer.byteLength(JSON.stringify(data)),
    where,
  };
}
