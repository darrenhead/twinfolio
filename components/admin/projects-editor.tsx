import { Plus, Trash2 } from "lucide-react";

import type { Project } from "@/lib/types";
import { CollapsibleSection } from "@/components/admin/collapsible-section";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

/**
 * The portfolio Projects editor — the work shown in the public `/projects` grid.
 * Lives under Knowledge (the twin's content), not Identity (the persona). Pure
 * presentational CRUD over `config.projects`; the parent owns the config + save.
 */
export function ProjectsEditor({
  projects,
  onChange,
}: {
  projects: Project[];
  onChange: (p: Project[]) => void;
}) {
  const patch = (i: number, p: Partial<Project>) =>
    onChange(projects.map((proj, j) => (j === i ? { ...proj, ...p } : proj)));

  const add = () =>
    onChange([
      ...projects,
      { slug: `project-${projects.length + 1}`, name: "", description: "", tags: [] },
    ]);

  return (
    <CollapsibleSection
      title="Projects"
      description="The work shown in your portfolio grid. (An interview can also add these for you.)"
      defaultOpen
    >
      <div className="space-y-4">
        {projects.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No projects yet. Add one here, or talk about a specific project in an interview and your
            twin will scaffold it.
          </p>
        ) : null}
        {projects.map((proj, i) => (
          <div key={i} className="space-y-3 rounded-lg border border-border p-4">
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
            <Field label="Description">
              <Textarea
                value={proj.description}
                onChange={(e) => patch(i, { description: e.target.value })}
                rows={2}
              />
            </Field>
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
            </div>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={add}>
          <Plus className="h-4 w-4" /> Add project
        </Button>
      </div>
    </CollapsibleSection>
  );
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
