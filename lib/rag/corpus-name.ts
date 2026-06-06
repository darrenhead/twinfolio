// ─────────────────────────────────────────────────────────────────────────────
// corpus-name.ts — filename sanitization for the corpus CRUD routes.
//
// SECURITY: every corpus file op reduces an arbitrary client string to a single
// safe filename. Path separators and `..` are stripped (basename), dotfiles are
// rejected, and only allowed extensions pass — so nothing can escape content/.
// Kept here (not inline in the route) so the traversal defenses are unit-tested.
// ─────────────────────────────────────────────────────────────────────────────
import { basename, extname } from "node:path";

import { CORPUS_EXTS, TEXT_EXTS } from "@/lib/rag/corpus-formats";

/** Extensions the editor can read + write (text only — binaries aren't UTF-8). */
export const TEXT_EXT = new Set<string>(TEXT_EXTS);

/** Extensions that may be opened/deleted — every accepted corpus format (text +
 *  the File-Search-only rich formats: PDFs, Office docs, images). */
export const DELETABLE_EXT = new Set<string>(CORPUS_EXTS);

/**
 * Reduce a client-supplied name to a safe EXISTING filename, or null if it
 * isn't one: no path separators or traversal (basename), no dotfiles, and the
 * extension must be in `allowed`.
 */
export function safeExistingName(name: unknown, allowed: Set<string>): string | null {
  const safe = basename(typeof name === "string" ? name : "");
  if (!safe || safe.startsWith(".") || !allowed.has(extname(safe).toLowerCase())) return null;
  return safe;
}

/**
 * Whether a name is an auto-managed convention file the editor shouldn't let
 * users rename: the persona `profile.md`, or a project doc (`project-<slug>.md`
 * README + `project-<slug>-*` uploads, written by the upload route). Matched
 * case-insensitively on the bare basename so traversal can't slip past it.
 */
export function isConventionFile(name: unknown): boolean {
  const safe = basename(typeof name === "string" ? name : "").toLowerCase();
  if (!safe) return false;
  return safe === "profile.md" || safe.startsWith("project-");
}

/**
 * Sanitize a user-typed NEW filename: strip to a basename, replace unsafe
 * characters, cap length, and coerce a missing extension to `.md`. Returns null
 * if nothing usable remains or the (explicit) extension isn't a text type.
 */
export function safeNewName(name: unknown): string | null {
  const base = basename(typeof name === "string" ? name : "")
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+/, "")
    .slice(0, 120);
  if (!base) return null;
  let safe = base;
  let ext = extname(safe).toLowerCase();
  if (!ext) {
    safe += ".md";
    ext = ".md";
  }
  if (!TEXT_EXT.has(ext)) return null;
  return safe;
}
