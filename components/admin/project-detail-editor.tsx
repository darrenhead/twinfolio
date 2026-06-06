"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Lock, Trash2 } from "lucide-react";

import type { Project, ProjectStatus } from "@/lib/types";
import { CollapsibleSection } from "@/components/admin/collapsible-section";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { ProjectIconUpload } from "@/components/admin/project-icon-upload";
import { ProjectInterviewLaunch } from "@/components/admin/project-interview-launch";
import { ProjectFiles } from "@/components/admin/project-files";
import { SaveBar, EditorStatus, useConfigEditor } from "@/app/admin/_lib";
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

/** Derive a URL-safe, kebab-case slug from a name (mirrors the old inline rule). */
function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Full-page Read/Update/Delete surface for ONE portfolio project — the detail
 * half of the Projects list → detail split. Self-contained like the corpus doc
 * editor: it owns its config editor (the Knowledge tab context isn't provided
 * off the tab routes) and renders its own back link + SaveBar.
 *
 * Edits flow through `patch()` → `setConfig` so the SaveBar stays the single
 * save path; the interview launcher + file uploader never save on their own.
 * The icon stores a small data URL inline on `iconPath` (LogoUpload's pattern).
 *
 * Slug behaviour: editable + name-tracked while `!slugLocked`; once the project
 * has attached content (README/uploads) the URL is frozen so its sources don't
 * orphan. On a successful save that changed the slug we replace the URL so it
 * matches the new permalink.
 */
export function ProjectDetailEditor({
  slug,
  slugLocked,
}: {
  /** The slug from the route — identifies which project to edit. */
  slug: string;
  /** When true, the project already has attached content; its URL is frozen. */
  slugLocked: boolean;
}) {
  const router = useRouter();
  const { config, setConfig, state, error, save } = useConfigEditor();

  // Whether the slug still tracks the name (auto-derive) vs. the user having
  // taken manual control of it. Only relevant when !slugLocked.
  const [slugTracksName, setSlugTracksName] = React.useState(true);
  const [confirmingDelete, setConfirmingDelete] = React.useState(false);
  // Track the project by slug, but follow it through renames. Editing the Name
  // auto-derives the slug; if we kept looking the project up by the immutable
  // ROUTE slug it would vanish the instant a key is pressed (the "Project not
  // found" flash). So we hold a local `currentSlug` that the rename handlers
  // advance, and re-sync it whenever the ROUTE slug changes (save→replace, or
  // navigating to a different project) via the standard reset-on-prop-change.
  const [currentSlug, setCurrentSlug] = React.useState(slug);
  const [routeSlug, setRouteSlug] = React.useState(slug);
  if (slug !== routeSlug) {
    setRouteSlug(slug);
    setCurrentSlug(slug);
  }

  if (!config) return <EditorStatus state={state} error={error} />;

  const index = config.projects.findIndex((p) => p.slug === currentSlug);
  const proj = index === -1 ? undefined : config.projects[index];

  if (!proj) {
    return (
      <div className="flex flex-1 flex-col gap-4">
        <BackLink />
        <div className="bg-muted/20 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border px-6 py-16 text-center">
          <p className="text-foreground text-sm font-medium">Project not found</p>
          <p className="text-muted-foreground mt-1 max-w-md text-sm">
            No project matches <span className="font-mono">{slug}</span>. It may have been renamed
            or removed.
          </p>
        </div>
      </div>
    );
  }

  const patch = (p: Partial<Project>) =>
    setConfig({
      ...config,
      projects: config.projects.map((q, j) => (j === index ? { ...q, ...p } : q)),
    });

  // Typing the Name derives the Slug while it still tracks the name (and the
  // project isn't slug-locked) — replicating the old name→slug autotrack.
  const onName = (name: string) => {
    if (!slugLocked && slugTracksName) {
      const nextSlug = slugify(name);
      patch({ name, slug: nextSlug });
      setCurrentSlug(nextSlug); // follow the auto-derived slug so the lookup holds
    } else {
      patch({ name });
    }
  };

  const onSlug = (value: string) => {
    setSlugTracksName(false); // the user took manual control of the slug
    const nextSlug = slugify(value);
    patch({ slug: nextSlug });
    setCurrentSlug(nextSlug);
  };

  const onSave = async () => {
    const ok = await save();
    // The slug only ever changes when !slugLocked; keep the URL in sync so the
    // permalink matches what was just saved.
    if (ok && proj.slug !== slug) {
      router.replace(`/admin/knowledge/projects/${encodeURIComponent(proj.slug)}`);
    }
  };

  const remove = () => {
    void (async () => {
      const next = {
        ...config,
        projects: config.projects.filter((_, j) => j !== index),
      };
      if (await save(next)) router.push("/admin/knowledge/projects");
    })();
  };

  return (
    <div className="flex flex-1 flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <BackLink />
          <h1 className="truncate text-lg font-medium">{proj.name || "Untitled project"}</h1>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="Delete project"
          onClick={() => setConfirmingDelete(true)}
          disabled={state === "saving"}
        >
          <Trash2 className="size-4" aria-hidden />
          Delete
        </Button>
      </div>

      <div className="space-y-6">
        {/* 1. Basics */}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name">
            <Input value={proj.name} onChange={(e) => onName(e.target.value)} />
          </Field>
          <Field
            label="Slug"
            hint={
              slugLocked
                ? "Locked — this project has attached content (README/uploads), so its URL can't change."
                : "URL-safe, kebab-case."
            }
          >
            {slugLocked ? (
              <div className="border-input bg-muted/40 text-muted-foreground flex h-11 w-full items-center gap-2 rounded-lg border px-3.5 py-2 font-mono text-sm">
                <Lock className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">{proj.slug}</span>
              </div>
            ) : (
              <Input value={proj.slug} onChange={(e) => onSlug(e.target.value)} />
            )}
          </Field>
        </div>

        {/* 2. Description */}
        <Field label="Description">
          <Textarea
            value={proj.description}
            onChange={(e) => patch({ description: e.target.value })}
            rows={2}
          />
        </Field>

        {/* 3. Metadata: tags, year, status, icon */}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tags" hint="Comma-separated.">
            <Input
              value={proj.tags.join(", ")}
              onChange={(e) =>
                patch({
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
                patch({ year: e.target.value ? Number(e.target.value) : undefined })
              }
              placeholder="2025"
            />
          </Field>
          <Field label="Status" hint="Shown as a badge on the card.">
            <select
              value={proj.status ?? ""}
              onChange={(e) =>
                patch({ status: e.target.value ? (e.target.value as ProjectStatus) : undefined })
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
              onChange={(path) => patch({ iconPath: path || undefined })}
            />
          </Field>
        </div>

        {/* 4. Links */}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Live URL" hint="The deployed app (optional).">
            <Input
              type="url"
              value={proj.links?.live ?? ""}
              onChange={(e) => patch({ links: { ...proj.links, live: e.target.value || undefined } })}
              placeholder="https://example.com"
            />
          </Field>
          <Field label="Repo URL" hint="GitHub or source (optional).">
            <Input
              type="url"
              value={proj.links?.repo ?? ""}
              onChange={(e) => patch({ links: { ...proj.links, repo: e.target.value || undefined } })}
              placeholder="https://github.com/you/repo"
            />
          </Field>
        </div>

        {/* 5. Interview + files (per project) */}
        <div className="flex flex-wrap items-start gap-3 rounded-lg border border-border bg-muted/20 p-3">
          <div className="shrink-0">
            <ProjectInterviewLaunch slug={proj.slug} name={proj.name} />
          </div>
          <div className="min-w-0 flex-1">
            <ProjectFiles slug={proj.slug} onRefresh={() => router.refresh()} />
          </div>
        </div>

        {/* 6. Case study (collapsed by default) */}
        <CollapsibleSection
          title="Case Study (Optional)"
          description="Add a deeper narrative for the project detail page."
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Problem">
              <Textarea
                value={proj.caseStudy?.problem ?? ""}
                onChange={(e) => patchCaseStudy(patch, proj, { problem: e.target.value })}
                rows={3}
              />
            </Field>
            <Field label="Approach">
              <Textarea
                value={proj.caseStudy?.approach ?? ""}
                onChange={(e) => patchCaseStudy(patch, proj, { approach: e.target.value })}
                rows={3}
              />
            </Field>
            <Field label="Outcome">
              <Textarea
                value={proj.caseStudy?.outcome ?? ""}
                onChange={(e) => patchCaseStudy(patch, proj, { outcome: e.target.value })}
                rows={3}
              />
            </Field>
            <Field label="Learning" hint="What did you learn? (optional)">
              <Textarea
                value={proj.caseStudy?.learning ?? ""}
                onChange={(e) => patchCaseStudy(patch, proj, { learning: e.target.value })}
                rows={3}
              />
            </Field>
          </div>
        </CollapsibleSection>
      </div>

      <SaveBar state={state} error={error} onSave={() => void onSave()} />

      <ConfirmDialog
        open={confirmingDelete}
        onOpenChange={setConfirmingDelete}
        title="Delete this project?"
        description={
          <>
            <span className="text-foreground font-medium">{proj.name || "This project"}</span>{" "}
            will be removed from your portfolio. Any files and notes it has stay in your corpus.
            This can&rsquo;t be undone.
          </>
        }
        confirmLabel="Delete project"
        busy={state === "saving"}
        onConfirm={remove}
      />
    </div>
  );
}

/** Back to the compact projects list. */
function BackLink() {
  return (
    <Link
      href="/admin/knowledge/projects"
      aria-label="Back to Projects"
      className="text-muted-foreground hover:text-foreground hover:bg-accent inline-flex size-8 shrink-0 items-center justify-center rounded-md transition-colors"
    >
      <ArrowLeft className="size-4" aria-hidden />
    </Link>
  );
}

/**
 * Patch one case-study field, initializing the (optional) object on first edit.
 * `problem`/`approach`/`outcome` are required by the schema, so they default to
 * "" — the save validates the whole config before it ever persists.
 */
function patchCaseStudy(
  patch: (p: Partial<Project>) => void,
  proj: Project,
  next: Partial<NonNullable<Project["caseStudy"]>>,
) {
  patch({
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
