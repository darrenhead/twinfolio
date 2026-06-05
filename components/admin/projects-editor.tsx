"use client";

import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";

import type { Project, ProjectStatus } from "@/lib/types";
import { CollapsibleSection } from "@/components/admin/collapsible-section";
import { ProjectIconUpload } from "@/components/admin/project-icon-upload";
import { ProjectInterviewLaunch } from "@/components/admin/project-interview-launch";
import { ProjectFiles } from "@/components/admin/project-files";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

const STATUS_OPTIONS: { value: "" | ProjectStatus; label: string }[] = [
  { value: "", label: "—" },
  { value: "live", label: "Live" },
  { value: "wip", label: "In progress" },
  { value: "archived", label: "Archived" },
];

/**
 * The portfolio Projects editor — the work shown in the public `/projects` grid.
 * Lives under Knowledge (the twin's content), not Identity (the persona). Pure
 * presentational CRUD over `config.projects`; the parent owns the config + save.
 *
 * Each row is multi-section: basics (name/slug), description, metadata (tags,
 * year, status, icon), links (live/repo), a per-project interview launcher +
 * file uploader, and a collapsible case study. Every edit flows through
 * `patch()` → `onChange` so the parent SaveBar stays the single save path;
 * uploads/interview launches never save on their own. The icon stores a small
 * data URL inline on `iconPath` (LogoUpload's zero-infra pattern).
 */
export function ProjectsEditor({
  projects,
  onChange,
}: {
  projects: Project[];
  onChange: (p: Project[]) => void;
}) {
  const router = useRouter();
  const patch = (i: number, p: Partial<Project>) =>
    onChange(projects.map((proj, j) => (j === i ? { ...proj, ...p } : proj)));

  return (
    <CollapsibleSection
      title="Projects"
      description="The work shown in your portfolio grid. (An interview can also add these for you.)"
      defaultOpen
    >
      <div className="space-y-4">
        {projects.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No projects yet. Use <span className="text-foreground font-medium">Add</span> above, or
            talk about a specific project in an interview and your twin will scaffold it.
          </p>
        ) : null}
        {projects.map((proj, i) => (
          <div key={i} className="space-y-4 rounded-lg border border-border p-4">
            {/* 1. Header */}
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Project {i + 1}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Remove project"
                onClick={() => onChange(projects.filter((_, j) => j !== i))}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>

            {/* 2. Basics */}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Name">
                <Input value={proj.name} onChange={(e) => patch(i, { name: e.target.value })} />
              </Field>
              <Field label="Slug" hint="URL-safe, kebab-case.">
                <Input
                  value={proj.slug}
                  onChange={(e) =>
                    patch(i, {
                      slug: e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, "-")
                        .replace(/^-+|-+$/g, ""),
                    })
                  }
                />
              </Field>
            </div>

            {/* 3. Description */}
            <Field label="Description">
              <Textarea
                value={proj.description}
                onChange={(e) => patch(i, { description: e.target.value })}
                rows={2}
              />
            </Field>

            {/* 4. Metadata: tags, year, status, icon */}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Tags" hint="Comma-separated.">
                <Input
                  value={proj.tags.join(", ")}
                  onChange={(e) =>
                    patch(i, {
                      tags: e.target.value
                        .split(",")
                        .map((t) => t.trim())
                        .filter(Boolean),
                    })
                  }
                  placeholder="TypeScript, React"
                />
              </Field>
              <Field label="Year">
                <Input
                  type="number"
                  value={proj.year ?? ""}
                  onChange={(e) =>
                    patch(i, { year: e.target.value ? Number(e.target.value) : undefined })
                  }
                  placeholder="2025"
                />
              </Field>
              <Field label="Status" hint="Shown as a badge on the card.">
                <select
                  value={proj.status ?? ""}
                  onChange={(e) =>
                    patch(i, {
                      status: e.target.value ? (e.target.value as ProjectStatus) : undefined,
                    })
                  }
                  className="border-input focus-visible:border-ring focus-visible:ring-ring/25 flex h-11 w-full items-center rounded-lg border bg-background px-3.5 py-2 text-sm shadow-xs transition-[color,box-shadow,border-color] outline-none focus-visible:ring-[3px]"
                >
                  {STATUS_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Icon" hint="Optional. Replaces the initials chip.">
                <ProjectIconUpload
                  value={proj.iconPath}
                  onChange={(path) => patch(i, { iconPath: path || undefined })}
                />
              </Field>
            </div>

            {/* 5. Links */}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Live URL" hint="The deployed app (optional).">
                <Input
                  type="url"
                  value={proj.links?.live ?? ""}
                  onChange={(e) =>
                    patch(i, { links: { ...proj.links, live: e.target.value || undefined } })
                  }
                  placeholder="https://example.com"
                />
              </Field>
              <Field label="Repo URL" hint="GitHub or source (optional).">
                <Input
                  type="url"
                  value={proj.links?.repo ?? ""}
                  onChange={(e) =>
                    patch(i, { links: { ...proj.links, repo: e.target.value || undefined } })
                  }
                  placeholder="https://github.com/you/repo"
                />
              </Field>
            </div>

            {/* 6. Interview + files (per project) */}
            <div className="flex flex-wrap items-start gap-3 rounded-lg border-t border-border bg-muted/20 p-3">
              <div className="shrink-0">
                <ProjectInterviewLaunch slug={proj.slug} name={proj.name} />
              </div>
              <div className="min-w-0 flex-1">
                <ProjectFiles slug={proj.slug} onRefresh={() => router.refresh()} />
              </div>
            </div>

            {/* 7. Case study (collapsed by default to keep rows compact) */}
            <CollapsibleSection
              title="Case Study (Optional)"
              description="Add a deeper narrative for the project detail page."
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Problem">
                  <Textarea
                    value={proj.caseStudy?.problem ?? ""}
                    onChange={(e) => patchCaseStudy(patch, i, proj, { problem: e.target.value })}
                    rows={3}
                  />
                </Field>
                <Field label="Approach">
                  <Textarea
                    value={proj.caseStudy?.approach ?? ""}
                    onChange={(e) => patchCaseStudy(patch, i, proj, { approach: e.target.value })}
                    rows={3}
                  />
                </Field>
                <Field label="Outcome">
                  <Textarea
                    value={proj.caseStudy?.outcome ?? ""}
                    onChange={(e) => patchCaseStudy(patch, i, proj, { outcome: e.target.value })}
                    rows={3}
                  />
                </Field>
                <Field label="Learning" hint="What did you learn? (optional)">
                  <Textarea
                    value={proj.caseStudy?.learning ?? ""}
                    onChange={(e) => patchCaseStudy(patch, i, proj, { learning: e.target.value })}
                    rows={3}
                  />
                </Field>
              </div>
            </CollapsibleSection>
          </div>
        ))}
      </div>
    </CollapsibleSection>
  );
}

/**
 * Patch one case-study field, initializing the (optional) object on first edit.
 * `problem`/`approach`/`outcome` are required by the schema, so they default to
 * "" — the parent save validates the whole config before it ever persists.
 */
function patchCaseStudy(
  patch: (i: number, p: Partial<Project>) => void,
  i: number,
  proj: Project,
  next: Partial<NonNullable<Project["caseStudy"]>>,
) {
  patch(i, {
    caseStudy: {
      problem: proj.caseStudy?.problem ?? "",
      approach: proj.caseStudy?.approach ?? "",
      outcome: proj.caseStudy?.outcome ?? "",
      learning: proj.caseStudy?.learning,
      ...next,
    },
  });
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
