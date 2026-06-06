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
