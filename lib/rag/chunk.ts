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

/** A boundary candidate, or undefined when it would leave a sliver piece. */
function nonShort(i: number): number | undefined {
  return i >= MIN_CHARS ? i : undefined;
}

/**
 * Hard-split one oversized paragraph into ≤ MAX_CHARS pieces, preferring a
 * newline, then a sentence end, then a word break — falling back to a hard cut
 * for pathological boundary-free runs.
 *
 * Why this exists: blank-line splitting is only as good as the source. PDF
 * text extraction routinely yields page-long runs with no blank line anywhere,
 * and plain-text books wrap whole sections with single newlines — either way a
 * lone "paragraph" can run tens of thousands of characters. Unsplit, that
 * became ONE chunk far past the embedding API's per-input cap (8192 tokens for
 * text-embedding-3-small) and the whole index build died on an HTTP 400.
 */
function splitLongParagraph(p: string): string[] {
  if (p.length <= MAX_CHARS) return [p];
  const pieces: string[] = [];
  let rest = p;
  while (rest.length > MAX_CHARS) {
    const window = rest.slice(0, MAX_CHARS);
    // Best boundary inside the window, searched from the back. The sentence
    // cut lands AFTER the period; its +1 also turns lastIndexOf's -1 miss into
    // 0, which nonShort rejects, so the chain falls through cleanly.
    const cut =
      nonShort(window.lastIndexOf("\n")) ??
      nonShort(window.lastIndexOf(". ") + 1) ??
      nonShort(window.lastIndexOf(" ")) ??
      MAX_CHARS; // no usable boundary at all — hard cut
    pieces.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) pieces.push(rest);
  return pieces.filter(Boolean);
}

/**
 * Chunk a document into passages. Returns [] for empty input. Every emitted
 * chunk is bounded (≤ MAX_CHARS + OVERLAP_CHARS + separator) no matter how
 * boundary-poor the source text is.
 */
export function chunkDocument(text: string, source: string): Chunk[] {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const paragraphs = normalized
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .flatMap(splitLongParagraph);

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
    if (buf.length >= MAX_CHARS) flush();
  }
  // Final flush — but don't emit a chunk that's only leftover overlap.
  const tail = buf.trim();
  if (tail && (chunks.length === 0 || tail.length > OVERLAP_CHARS)) {
    chunks.push({ source, index: chunks.length, text: tail });
  }

  return chunks;
}
