// ─────────────────────────────────────────────────────────────────────────────
// sources.ts — derive a project's "Sources" list from what it already has.
//
// No schema field, no authoring step: a project's sources fall out of its
// existing config + corpus. links.live → "Visit site", caseStudy → "Case
// study", tags → "Tech stack", project-<slug>.md → "Project README",
// project-<slug>-*.md uploads → one "file" each, links.repo → "GitHub". A
// project with only a name + description yields [].
// Order is fixed + deterministic so the list (and its snapshot test) is stable.
// ─────────────────────────────────────────────────────────────────────────────

import type { Project } from "@/lib/types";

/**
 * A source row. `site`/`repo` carry an external `url`; the rest render their
 * preview from the project itself (`casestudy`, `techstack`), the corpus doc
 * (`readme`), or an uploaded project file (`file`, previewed from `text`).
 * `repo` opens externally (GitHub refuses framing); the others open the sheet.
 */
export type DerivedSourceKind = "site" | "casestudy" | "techstack" | "readme" | "file" | "repo";

export type DerivedSource = {
  /** Stable key. Fixed strings for the singletons; `file-<basename>` per upload. */
  id: string;
  title: string;
  subtitle?: string;
  kind: DerivedSourceKind;
  /** External target for `site` / `repo`. */
  url?: string;
  /** Markdown body for a `file` source, surfaced in the preview sheet. */
  text?: string;
};

/** An uploaded project file: its corpus filename + text (null for binaries like PDF). */
export type ProjectFile = { name: string; text: string | null };

/** Pretty host+path for a link subtitle: "https://denpyo.com/en/" → "denpyo.com/en". */
export function prettyHost(url: string): string {
  try {
    const u = new URL(url);
    return (u.host + u.pathname).replace(/^www\./, "").replace(/\/$/, "");
  } catch {
    return url;
  }
}

/**
 * Turn a `project-<slug>-notes.md` corpus filename into a readable title:
 * strip the `project-<slug>-` prefix and `.md` extension, swap dashes for
 * spaces. Falls back to the raw name if it doesn't carry the prefix.
 */
function fileTitle(name: string, slug: string): string {
  const prefix = `project-${slug}-`;
  const body = (name.startsWith(prefix) ? name.slice(prefix.length) : name).replace(/\.[^.]+$/, "");
  return body.replace(/[-_]+/g, " ").trim() || name;
}

export function deriveSources(
  project: Project,
  hasReadme: boolean,
  files: ProjectFile[] = [],
): DerivedSource[] {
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
  // Uploaded project files (project-<slug>-*.md). One row each, after the
  // README, in the order the corpus lists them (already deterministic).
  for (const f of files) {
    out.push({
      id: `file-${f.name}`,
      title: fileTitle(f.name, project.slug),
      subtitle: f.name,
      kind: "file",
      text: f.text ?? undefined,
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
