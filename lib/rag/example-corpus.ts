// ─────────────────────────────────────────────────────────────────────────────
// example-corpus.ts — remove the shipped sample corpus on first real save
// (SERVER-ONLY).
//
// A fresh clone ships the example corpus (content/profile.md + content/
// project-predictive-mind.md — "Dr. Lena Hoffmann"). Once the owner commits
// their OWN identity, those sample files must go — otherwise the twin would
// keep grounding on Lena and publishing would carry her bio into the deployed
// site.
//
// We tag each shipped sample with an HTML-comment sentinel at the very top
// (invisible in rendering, harmless in retrieval) so we can find + delete them
// robustly across renames. We also drop the stale local index so retrieval
// returns [] until the owner re-indexes their own content.
//
// Best-effort + degrade-safe: guarded behind canWriteEnv() (dev/local-fs only),
// never throws, logs on failure.
// ─────────────────────────────────────────────────────────────────────────────
import { existsSync, readdirSync, readFileSync, statSync, unlinkSync } from "node:fs";
import { resolve } from "node:path";

import { config } from "@/lib/config";
import { canWriteEnv } from "@/lib/keys/env-file";
import { VECTORS_FILENAME } from "@/lib/rag/vectors-file";

/** Marker line written at the top of every shipped sample corpus file. */
export const SAMPLE_SENTINEL = "<!-- twinfolio:sample -->";

/**
 * A shipped DEMO sample (sentinel-marked) — excluded from indexing so the
 * example owner's bio never grounds a real twin. Shared by the in-app provision
 * route AND scripts/provision-store.ts so the two never disagree about what
 * counts as sample content. Text files only (the sentinel is an HTML comment,
 * so it can only appear in text formats); never throws.
 */
export function isSampleFile(path: string): boolean {
  if (!/\.(md|mdx|txt)$/i.test(path)) return false;
  try {
    return readFileSync(path, "utf8").includes(SAMPLE_SENTINEL);
  } catch {
    return false;
  }
}

/**
 * Delete the shipped example corpus (sentinel-tagged files in the content dir)
 * plus the stale local vectors index, so the owner's freshly-saved identity
 * isn't shadowed by Lena's bio. Returns the relative paths that were removed.
 *
 * No-op (returns `{ removed: [] }`) unless `canWriteEnv()` — i.e. local dev with
 * a writable filesystem. Never throws; logs and continues on any failure.
 */
export function removeExampleCorpus(): { removed: string[] } {
  const removed: string[] = [];
  if (!canWriteEnv()) return { removed };

  const dir = resolve(process.cwd(), config.rag.contentDir);

  // Remove every sentinel-tagged sample file in the content directory.
  try {
    for (const name of readdirSync(dir)) {
      const path = resolve(dir, name);
      try {
        if (!statSync(path).isFile()) continue;
        const text = readFileSync(path, "utf8");
        if (!text.includes(SAMPLE_SENTINEL)) continue;
        unlinkSync(path);
        removed.push(`${config.rag.contentDir}/${name}`);
      } catch (err) {
        console.error(`[rag/example-corpus] could not inspect/remove ${name}:`, err);
      }
    }
  } catch (err) {
    console.error("[rag/example-corpus] could not read content dir:", err);
  }

  // Drop the stale local index (same path vectors-file.ts derives) so retrieval
  // returns [] until the owner re-indexes their own content.
  const indexPath = resolve(dir, VECTORS_FILENAME);
  try {
    if (existsSync(indexPath)) {
      unlinkSync(indexPath);
      removed.push(`${config.rag.contentDir}/${VECTORS_FILENAME}`);
    }
  } catch (err) {
    console.error("[rag/example-corpus] could not remove stale index:", err);
  }

  return { removed };
}
