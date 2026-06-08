// ─────────────────────────────────────────────────────────────────────────────
// extract-topics.ts — LLM entity extraction for the twin map (SERVER-ONLY).
//
// The map's structural floor is markdown headings (graph.ts). But a résumé or a
// PDF extracted as plain text has no headings, so it would web to nothing. This
// pulls the key ENTITIES — roles, employers, skills, places, languages, themes —
// out of a doc's text with one cheap OpenRouter call, so the map blooms from a
// plain CV too. Runs through the OpenRouter key (NO Gemini needed), matching the
// rest of the local backend.
//
// Cached by content hash in `content/.topics.json` (gitignored) so the map only
// pays the model cost when a doc is new or changed — never on every view.
// Degrade-safe: no key, a parse failure, or a read-only filesystem all fall back
// to "no extracted topics" (the heading-based graph still renders).
// ─────────────────────────────────────────────────────────────────────────────
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { generateText } from "ai";

import { config } from "@/lib/config";
import { MAX_OUTPUT_TOKENS, getChatModel, hasOpenRouter } from "@/lib/ai/openrouter";

/** Cheap, fast, reliably reachable on OpenRouter — same default as the captioner.
 *  Pinned (not the owner's chat brain) so extraction works even on a text-only
 *  default model, and stays inexpensive. */
const TOPICS_MODEL = "google/gemini-2.5-flash-lite";
const MAX_INPUT_CHARS = 8000;

const SYSTEM =
  "You extract the key entities from ONE document for a personal knowledge graph. " +
  "Pull the most important: roles/titles, employers & organizations, skills & tools, " +
  "places, languages, and notable themes or projects. Return 4–10 SHORT labels " +
  "(1–3 words each), most important first, deduplicated. Output ONLY a JSON array " +
  "of strings — no prose, no markdown, no code fences.";

/**
 * Extract entity labels from a document's text. Returns [] on no key, empty text,
 * or any model/parse failure (never throws).
 */
export async function extractDocTopics(text: string): Promise<string[]> {
  if (!hasOpenRouter()) return [];
  const body = text.trim().slice(0, MAX_INPUT_CHARS);
  if (!body) return [];
  try {
    const { text: out } = await generateText({
      model: getChatModel(TOPICS_MODEL),
      system: SYSTEM,
      prompt: body,
      temperature: 0.2,
      maxOutputTokens: Math.min(256, MAX_OUTPUT_TOKENS),
    });
    const match = (out ?? "").match(/\[[\s\S]*\]/);
    if (!match) return [];
    const arr = JSON.parse(match[0]) as unknown;
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
      .map((s) => s.trim())
      .slice(0, 10);
  } catch (err) {
    console.warn(
      "[corpus/extract-topics] failed (skipping):",
      err instanceof Error ? err.message : String(err),
    );
    return [];
  }
}

// ── Content-hashed cache: content/.topics.json (gitignored) ──────────────────
type TopicsCache = Record<string, { hash: string; topics: string[] }>;

function cachePath(): string {
  return join(resolve(process.cwd(), config.rag.contentDir), ".topics.json");
}
function hashText(t: string): string {
  return createHash("sha256").update(t).digest("hex").slice(0, 16);
}
function loadCache(): TopicsCache {
  try {
    const p = cachePath();
    return existsSync(p) ? (JSON.parse(readFileSync(p, "utf8")) as TopicsCache) : {};
  } catch {
    return {};
  }
}
function saveCache(cache: TopicsCache): void {
  try {
    writeFileSync(cachePath(), JSON.stringify(cache));
  } catch {
    /* read-only filesystem (prod) — skip; the map just re-extracts next view */
  }
}

/**
 * Entity topics per document, cached by content hash. Only new/changed docs hit
 * the model; unchanged docs come straight from the cache. Extraction runs in
 * parallel. Returns an empty map (no extraction) when there's no OpenRouter key.
 */
export async function topicsForDocs(
  docs: { name: string; text: string | null }[],
): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  if (!hasOpenRouter()) return out;

  const cache = loadCache();
  const toExtract: { name: string; text: string; hash: string }[] = [];
  for (const d of docs) {
    if (!d.text) continue;
    const hash = hashText(d.text);
    const hit = cache[d.name];
    if (hit && hit.hash === hash) out.set(d.name, hit.topics);
    else toExtract.push({ name: d.name, text: d.text, hash });
  }

  if (toExtract.length > 0) {
    const results = await Promise.all(
      toExtract.map(async (d) => ({ name: d.name, hash: d.hash, topics: await extractDocTopics(d.text) })),
    );
    for (const r of results) {
      cache[r.name] = { hash: r.hash, topics: r.topics };
      out.set(r.name, r.topics);
    }
    saveCache(cache);
  }

  return out;
}
