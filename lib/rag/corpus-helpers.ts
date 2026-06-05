// ─────────────────────────────────────────────────────────────────────────────
// corpus-helpers.ts — project-scoped views over the corpus (SERVER-ONLY).
//
// Project uploads land as `project-<slug>-<name>.md` (see /api/corpus/upload).
// `listProjectFiles()` lists those for one project, excluding the project's main
// `project-<slug>.md` prose doc (that one surfaces as the "README" source).
// Used by the public project page and the admin Project Files manager so both
// agree on what a project's uploaded files are.
// ─────────────────────────────────────────────────────────────────────────────
import { listCorpus } from "@/lib/rag/corpus-store";

/**
 * Sanitize a project slug the same way the upload route does, so the
 * `project-<slug>-` match prefix lines up with how files were actually named.
 * Mirrors `sanitizeSlug()` in app/api/corpus/upload/route.ts (charset a-zA-Z0-9_-).
 */
function slugPrefix(slug: string): string {
  const safe = slug
    .replace(/[^a-zA-Z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+/, "")
    .replace(/[-.]+$/, "");
  return `project-${safe}-`;
}

/**
 * List a project's uploaded corpus files — basenames of everything matching
 * `project-<slug>-*` (any listable extension), excluding the main
 * `project-<slug>.md` README. Returns [] on any failure (degrade, never throw).
 * Order follows `listCorpus()` (alphabetical), so the result is deterministic.
 */
export async function listProjectFiles(slug: string): Promise<string[]> {
  const prefix = slugPrefix(slug);
  const readme = `project-${slug}.md`;
  try {
    return (await listCorpus())
      .map((f) => f.name)
      .filter((name) => name !== readme && name.startsWith(prefix));
  } catch {
    return [];
  }
}
