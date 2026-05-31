"use client";

import { Plus, Trash2 } from "lucide-react";
import { useConfigEditor, SectionHeader, SaveBar, EditorStatus } from "../_lib";
import type { TwinfolioConfig } from "@/lib/config/schema";
import type { Project } from "@/lib/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export default function IdentityPage() {
  const { config, setConfig, state, error, save } = useConfigEditor();

  if (!config) {
    return (
      <>
        <SectionHeader title="Identity" />
        <EditorStatus state={state} error={error} />
      </>
    );
  }

  const patchPersona = (p: Partial<TwinfolioConfig["persona"]>) =>
    setConfig({ ...config, persona: { ...config.persona, ...p } });
  const patchSite = (s: Partial<TwinfolioConfig["site"]>) =>
    setConfig({ ...config, site: { ...config.site, ...s } });
  const patchSocial = (s: Partial<TwinfolioConfig["site"]["social"]>) =>
    setConfig({ ...config, site: { ...config.site, social: { ...config.site.social, ...s } } });

  const setGuardrails = (lines: string[]) =>
    patchPersona({ guardrails: lines });

  const setProjects = (projects: Project[]) => setConfig({ ...config, projects });

  return (
    <>
      <SectionHeader
        title="Identity"
        description="Who your twin is and what it can talk about. This shapes the system prompt and the portfolio."
      />

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Persona</CardTitle>
            <CardDescription>Name, role, and voice.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name">
                <Input
                  value={config.persona.name}
                  onChange={(e) => patchPersona({ name: e.target.value })}
                  placeholder="Your Name"
                />
              </Field>
              <Field label="Role">
                <Input
                  value={config.persona.role}
                  onChange={(e) => patchPersona({ role: e.target.value })}
                  placeholder="Product Engineer"
                />
              </Field>
            </div>
            <Field label="Short bio" hint="One or two sentences. Shown on the hero.">
              <Textarea
                value={config.persona.shortBio}
                onChange={(e) => patchPersona({ shortBio: e.target.value })}
                rows={3}
              />
            </Field>
            <Field label="Positioning" hint="Voice rules injected into the system prompt.">
              <Textarea
                value={config.persona.positioning}
                onChange={(e) => patchPersona({ positioning: e.target.value })}
                rows={4}
              />
            </Field>
            <Field label="Greeting" hint="First message shown in the chat.">
              <Textarea
                value={config.persona.greeting}
                onChange={(e) => patchPersona({ greeting: e.target.value })}
                rows={2}
              />
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Guardrails</CardTitle>
            <CardDescription>Hard rules the twin must follow. One per line.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {config.persona.guardrails.map((rule, i) => (
              <div key={i} className="flex gap-2">
                <Input
                  value={rule}
                  onChange={(e) => {
                    const next = [...config.persona.guardrails];
                    next[i] = e.target.value;
                    setGuardrails(next);
                  }}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Remove guardrail"
                  onClick={() => setGuardrails(config.persona.guardrails.filter((_, j) => j !== i))}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setGuardrails([...config.persona.guardrails, ""])}
            >
              <Plus className="h-4 w-4" /> Add guardrail
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Site</CardTitle>
            <CardDescription>Name, tagline, and social links.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Site name">
                <Input value={config.site.name} onChange={(e) => patchSite({ name: e.target.value })} />
              </Field>
              <Field label="Tagline">
                <Input value={config.site.tagline} onChange={(e) => patchSite({ tagline: e.target.value })} />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="GitHub">
                <Input
                  value={config.site.social.github ?? ""}
                  onChange={(e) => patchSocial({ github: e.target.value || undefined })}
                  placeholder="https://github.com/you"
                />
              </Field>
              <Field label="LinkedIn">
                <Input
                  value={config.site.social.linkedin ?? ""}
                  onChange={(e) => patchSocial({ linkedin: e.target.value || undefined })}
                  placeholder="https://linkedin.com/in/you"
                />
              </Field>
              <Field label="X / Twitter">
                <Input
                  value={config.site.social.x ?? ""}
                  onChange={(e) => patchSocial({ x: e.target.value || undefined })}
                  placeholder="https://x.com/you"
                />
              </Field>
              <Field label="Email">
                <Input
                  value={config.site.social.email ?? ""}
                  onChange={(e) => patchSocial({ email: e.target.value || undefined })}
                  placeholder="you@example.com"
                />
              </Field>
            </div>
          </CardContent>
        </Card>

        <ProjectsEditor projects={config.projects} onChange={setProjects} />
      </div>

      <SaveBar state={state} error={error} onSave={() => void save()} />
    </>
  );
}

function ProjectsEditor({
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
    <Card>
      <CardHeader>
        <CardTitle>Projects</CardTitle>
        <CardDescription>The work shown in your portfolio grid.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {projects.length === 0 ? (
          <p className="text-sm text-muted-foreground">No projects yet.</p>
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
      </CardContent>
    </Card>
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
