/**
 * Next auto-generated project slug. Used when the operator adds a project — from
 * the Knowledge tab or the sidebar's New launcher — a `project-N` numbered by the
 * current project count, then bumped past any existing `project-N` so a prior
 * delete can't make the new slug collide with (and shadow) an existing one.
 *
 * Pure + deterministic by design: shared by both call sites and unit-testable
 * without a config fetch. `n` starts at the count (not the max index), so the
 * result tracks how many projects exist rather than filling gaps.
 */
export function nextProjectSlug(existingSlugs: string[]): string {
  const taken = new Set(existingSlugs);
  let n = existingSlugs.length + 1;
  while (taken.has(`project-${n}`)) n += 1;
  return `project-${n}`;
}

/** URL-safe, kebab-case slug from a project name (mirrors the editor's rule). */
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * A unique slug for a NEW project named by the owner: slugify the name, then
 * suffix -2, -3, … on collision. Returns `nextProjectSlug` (project-N) when the
 * name slugifies to empty — so creation always yields a valid, unique slug.
 */
export function projectSlugFromName(name: string, existingSlugs: string[]): string {
  const base = slugify(name);
  if (!base) return nextProjectSlug(existingSlugs);
  const taken = new Set(existingSlugs);
  if (!taken.has(base)) return base;
  for (let i = 2; i < 1000; i++) {
    if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
  }
  return nextProjectSlug(existingSlugs);
}
