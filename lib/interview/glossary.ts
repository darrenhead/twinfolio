// ─────────────────────────────────────────────────────────────────────────────
// glossary.ts — protect the owner's COINED proper nouns through the distil
// pipeline (PURE, deterministic, no model). The interview model can re-space or
// re-case a name it doesn't recognize — e.g. a product "Autousers" becomes
// "Auto Users", "TwinFolio" becomes "Twin Folio". The owner's config is the
// source of truth for how their own names are spelled, so we build a glossary of
// canonical terms from it (+ a few harvested from the corpus) and snap variants
// back to the canonical form BEFORE the distilled notes become the corpus.
//
// This is a first-class correctness pass, not polish: a twin that mangles the
// owner's own product names erodes the exact trust the product is built on.
// ─────────────────────────────────────────────────────────────────────────────

export type GlossaryInput = {
  ownerName: string;
  projects: { name: string; slug: string; tags: string[] }[];
  corpus: string;
};

/** Minimum normalized-key length to protect (avoids mangling "AI", "UX", "go"). */
const MIN_KEY_LEN = 4;
/** Longest span (in words) a single canonical term may cover. */
const MAX_WORDS = 4;

/** Generic words that should never be force-normalized even if they appear in config. */
const STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "your", "you", "are", "have",
  "about", "into", "their", "they", "them", "than", "then", "what", "when", "where",
  "work", "team", "data", "model", "code", "site", "page", "app", "tool", "stuff",
  "thing", "project", "design", "product", "system", "service", "company", "people",
]);

/** Normalized matching key: lowercase, strip everything but [a-z0-9]. */
function keyOf(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

/** Distinctive tokens worth protecting, harvested from existing corpus text. */
function corpusCandidates(corpus: string): string[] {
  const out: string[] = [];
  // CamelCase / internal-caps compounds: OpenRouter, PredictiveMind, Autousers.
  for (const m of corpus.matchAll(/\b[A-Z][a-z0-9]+(?:[A-Z][a-z0-9]+)+\b/g)) out.push(m[0]);
  // ALL-CAPS acronyms (length filtered by MIN_KEY_LEN later): WCAG, JSON.
  for (const m of corpus.matchAll(/\b[A-Z]{3,}\b/g)) out.push(m[0]);
  return out;
}

/**
 * Build the list of canonical proper-noun terms to protect — from the owner name,
 * project names (and their de-slugged slugs), tags, plus distinctive corpus
 * tokens. De-duped by normalized key; the longest/most-specific canonical wins.
 */
export function buildGlossary(input: GlossaryInput): string[] {
  const raw: string[] = [];
  if (input.ownerName) raw.push(input.ownerName);
  for (const p of input.projects ?? []) {
    // The project NAME is the owner's authoritative spelling — the canonical we
    // snap to. The slug is derived from it (redundant for keying), so we don't
    // add it as a separate, uglier lowercase candidate.
    if (p.name) raw.push(p.name);
    for (const t of p.tags ?? []) if (t) raw.push(t);
  }
  raw.push(...corpusCandidates(input.corpus ?? ""));

  const byKey = new Map<string, string>();
  for (const term of raw) {
    const t = term.trim();
    const k = keyOf(t);
    if (k.length < MIN_KEY_LEN || STOPWORDS.has(k)) continue;
    const prev = byKey.get(k);
    if (!prev || t.length > prev.length) byKey.set(k, t);
  }
  return [...byKey.values()];
}

/**
 * Snap proper-noun variants in `text` to their canonical form. Longest-match
 * token walk: at each word, try joining up to MAX_WORDS consecutive words across
 * simple separators (spaces/hyphens only — never across punctuation or newlines),
 * and if the joined letters match a canonical term's key, replace the span with
 * the canonical spelling. Fixes "Auto Users" → "Autousers", "auto-users" →
 * "Autousers", and re-cases "AUTOUSERS" → "Autousers", without touching unrelated
 * prose or short/common words.
 */
export function normalizeProperNouns(text: string, canonicalTerms: string[]): string {
  if (!text || canonicalTerms.length === 0) return text;

  const map = new Map<string, string>();
  for (const term of canonicalTerms) {
    const k = keyOf(term);
    if (k.length >= MIN_KEY_LEN && !STOPWORDS.has(k)) map.set(k, term);
  }
  if (map.size === 0) return text;

  // Split into alternating word / gap segments, preserving gaps so anything we
  // don't replace is reconstructed exactly.
  const tokens = text.match(/[A-Za-z0-9]+|[^A-Za-z0-9]+/g);
  if (!tokens) return text;
  const segs = tokens.map((t) => ({ word: /^[A-Za-z0-9]/.test(t), t }));

  let out = "";
  let i = 0;
  while (i < segs.length) {
    if (!segs[i].word) {
      out += segs[i].t;
      i += 1;
      continue;
    }
    // Collect up to MAX_WORDS words from i, only crossing space/hyphen gaps.
    const wordIdx: number[] = [i];
    let j = i;
    while (wordIdx.length < MAX_WORDS) {
      const gap = segs[j + 1];
      const word = segs[j + 2];
      if (!gap || !word || gap.word || !word.word || !/^[ \t-]+$/.test(gap.t)) break;
      wordIdx.push(j + 2);
      j += 2;
    }
    // Try the LONGEST match first so an inner term inside a longer run is still found.
    let matched = false;
    for (let n = wordIdx.length; n >= 1; n -= 1) {
      let k = "";
      for (let w = 0; w < n; w += 1) k += segs[wordIdx[w]].t.toLowerCase();
      const canon = map.get(k);
      if (canon) {
        const last = wordIdx[n - 1];
        const span = segs.slice(i, last + 1).map((s) => s.t).join("");
        out += span === canon ? span : canon;
        i = last + 1; // the trailing gap (if any) is emitted next iteration
        matched = true;
        break;
      }
    }
    if (!matched) {
      out += segs[i].t;
      i += 1;
    }
  }
  return out;
}
