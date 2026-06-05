// ─────────────────────────────────────────────────────────────────────────────
// sources.ts — derive a project's "Sources" list from what it already has.
//
// No schema field, no authoring step: a project's sources fall out of its
// existing config + corpus. links.live → "Visit site", caseStudy → "Case
// study", tags → "Tech stack", project-<slug>.md → "Project README",
// links.repo → "GitHub". A project with only a name + description yields [].
// Order is fixed + deterministic so the list (and its snapshot test) is stable.
// ─────────────────────────────────────────────────────────────────────────────

import type { Project } from "@/lib/types";

/**
 * A source row. `site`/`repo` carry an external `url`; the rest render their
 * preview from the project itself (`casestudy`, `techstack`) or the corpus
 * doc (`readme`). `repo` opens externally (GitHub refuses framing); the others
 * open the preview sheet.
 */
export type DerivedSourceKind = "site" | "casestudy" | "techstack" | "readme" | "repo";

export type DerivedSource = {
  id: DerivedSourceKind;
  title: string;
  subtitle?: string;
  kind: DerivedSourceKind;
  /** External target for `site` / `repo`. */
  url?: string;
};

/** Pretty host+path for a link subtitle: "https://denpyo.com/en/" → "denpyo.com/en". */
export function prettyHost(url: string): string {
  try {
    const u = new URL(url);
    return (u.host + u.pathname).replace(/^www\./, "").replace(/\/$/, "");
  } catch {
    return url;
  }
}

export function deriveSources(project: Project, hasReadme: boolean): DerivedSource[] {
  const out: DerivedSource[] = [];

  if (project.links?.live) {
    out.push({
      id: "site",
      title: "Visit site",
      subtitle: prettyHost(project.links.live),
      kind: "site",
      url: project.links.live,
    });
  }
  if (project.caseStudy) {
    out.push({
      id: "casestudy",
      title: "Case study",
      subtitle: "Problem, approach & outcome",
      kind: "casestudy",
    });
  }
  if (project.tags.length > 0) {
    const n = project.tags.length;
    out.push({
      id: "techstack",
      title: "Tech stack",
      subtitle: `${n} ${n === 1 ? "technology" : "technologies"}`,
      kind: "techstack",
    });
  }
  if (hasReadme) {
    out.push({
      id: "readme",
      title: "Project README",
      subtitle: "The full write-up",
      kind: "readme",
    });
  }
  if (project.links?.repo) {
    out.push({
      id: "repo",
      title: "GitHub",
      subtitle: prettyHost(project.links.repo),
      kind: "repo",
      url: project.links.repo,
    });
  }

  return out;
}
