// ─────────────────────────────────────────────────────────────────────────────
// chunk.ts — split a markdown/text document into retrieval passages.
//
// Deterministic (no model call): packs blank-line-separated paragraphs into
// ~MAX_CHARS windows so each chunk stays a coherent unit, with a short overlap
// so a fact that straddles a boundary is still retrievable. Used by the local
// embeddings index.
// ─────────────────────────────────────────────────────────────────────────────

export type Chunk = { source: string; index: number; text: string };

/** ~350 tokens. Small enough for precise retrieval, big enough to hold context. */
const MAX_CHARS = 1400;
/** Don't flush a chunk smaller than this unless the doc ends. */
const MIN_CHARS = 250;
/** Tail of the previous chunk repeated at the head of the next. */
const OVERLAP_CHARS = 160;

/**
 * Chunk a document into passages. Returns [] for empty input.
 */
export function chunkDocument(text: string, source: string): Chunk[] {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const paragraphs = normalized
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: Chunk[] = [];
  let buf = "";

  const flush = () => {
    const t = buf.trim();
    if (t) chunks.push({ source, index: chunks.length, text: t });
    // Carry a short overlap into the next chunk.
    buf = t.length > OVERLAP_CHARS ? t.slice(-OVERLAP_CHARS) : "";
  };

  for (const p of paragraphs) {
    if (buf.length >= MIN_CHARS && buf.length + p.length + 2 > MAX_CHARS) {
      flush();
    }
    buf += (buf ? "\n\n" : "") + p;
    while (buf.length >= MAX_CHARS) flush();
  }
  // Final flush — but don't emit a chunk that's only leftover overlap.
  const tail = buf.trim();
  if (tail && (chunks.length === 0 || tail.length > OVERLAP_CHARS)) {
    chunks.push({ source, index: chunks.length, text: tail });
  }

  return chunks;
}
