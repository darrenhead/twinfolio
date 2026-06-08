"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Lock, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";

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

const STATUS_OPTIONS: { value: "" | ProjectStatus; labelKey: string }[] = [
  { value: "", labelKey: "statusOptions.none" },
  { value: "live", labelKey: "statusOptions.live" },
  { value: "wip", labelKey: "statusOptions.wip" },
  { value: "archived", labelKey: "statusOptions.archived" },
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
  const t = useTranslations("adminKnowledge");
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
          <p className="text-foreground text-sm font-medium">{t("notFound.title")}</p>
          <p className="text-muted-foreground mt-1 max-w-md text-sm">
            {t.rich("notFound.description", {
              slug: () => <span className="font-mono">{slug}</span>,
            })}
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
      {/* Header — title on the left; the two primary actions on the right.
          "Interview about this" is the lead action (primary), Delete sits beside
          it (outline) so the destructive control reads as secondary. */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <BackLink />
          <h1 className="truncate text-lg font-medium">{proj.name || t("untitledProject")}</h1>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <ProjectInterviewLaunch slug={proj.slug} name={proj.name} variant="default" />
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={t("deleteProjectAria")}
            onClick={() => setConfirmingDelete(true)}
            disabled={state === "saving"}
          >
            <Trash2 className="size-4" aria-hidden />
            {t("delete")}
          </Button>
        </div>
      </div>

      <div className="space-y-6">
        {/* 1. Content first — lead with the dropzone so adding notes/files (what
            actually grounds the twin) is the obvious first move, ahead of the
            structured metadata. The interview action lives in the header now. */}
        <section className="border-border bg-muted/20 space-y-3 rounded-xl border p-4">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold">{t("projectContent.title")}</h2>
            <p className="text-muted-foreground text-xs leading-relaxed">
              {t("projectContent.description")}
            </p>
          </div>
          <ProjectFiles slug={proj.slug} onRefresh={() => router.refresh()} />
        </section>

        {/* 2. Basics */}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("fields.name")}>
            <Input value={proj.name} onChange={(e) => onName(e.target.value)} />
          </Field>
          <Field
            label={t("fields.slug")}
            hint={slugLocked ? t("fields.slugHintLocked") : t("fields.slugHint")}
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

        {/* 3. Description */}
        <Field label={t("fields.description")}>
          <Textarea
            value={proj.description}
            onChange={(e) => patch({ description: e.target.value })}
            rows={2}
          />
        </Field>

        {/* 4. Details — tags full-width (they run long); year + status paired;
            the icon uploader on its own row so the grid stays even. */}
        <Field label={t("fields.tags")} hint={t("fields.tagsHint")}>
          <Input
            value={proj.tags.join(", ")}
            onChange={(e) =>
              patch({
                tags: e.target.value
                  .split(",")
                  .map((tag) => tag.trim())
                  .filter(Boolean),
              })
            }
            placeholder={t("fields.tagsPlaceholder")}
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("fields.year")}>
            <Input
              type="number"
              value={proj.year ?? ""}
              onChange={(e) =>
                patch({ year: e.target.value ? Number(e.target.value) : undefined })
              }
              placeholder={t("fields.yearPlaceholder")}
            />
          </Field>
          <Field label={t("fields.status")} hint={t("fields.statusHint")}>
            <select
              value={proj.status ?? ""}
              onChange={(e) =>
                patch({ status: e.target.value ? (e.target.value as ProjectStatus) : undefined })
              }
              className="border-input focus-visible:border-ring focus-visible:ring-ring/25 flex h-11 w-full items-center rounded-lg border bg-background px-3.5 py-2 text-sm shadow-xs transition-[color,box-shadow,border-color] outline-none focus-visible:ring-[3px]"
            >
              {STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {t(o.labelKey)}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label={t("fields.icon")} hint={t("fields.iconHint")}>
          <ProjectIconUpload
            value={proj.iconPath}
            onChange={(path) => patch({ iconPath: path || undefined })}
          />
        </Field>

        {/* 5. Links */}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("fields.liveUrl")} hint={t("fields.liveUrlHint")}>
            <Input
              type="url"
              value={proj.links?.live ?? ""}
              onChange={(e) => patch({ links: { ...proj.links, live: e.target.value || undefined } })}
              placeholder={t("fields.liveUrlPlaceholder")}
            />
          </Field>
          <Field label={t("fields.repoUrl")} hint={t("fields.repoUrlHint")}>
            <Input
              type="url"
              value={proj.links?.repo ?? ""}
              onChange={(e) => patch({ links: { ...proj.links, repo: e.target.value || undefined } })}
              placeholder={t("fields.repoUrlPlaceholder")}
            />
          </Field>
        </div>

        {/* 6. Case study (collapsed by default) */}
        <CollapsibleSection
          title={t("caseStudy.title")}
          description={t("caseStudy.description")}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("caseStudy.problem")}>
              <Textarea
                value={proj.caseStudy?.problem ?? ""}
                onChange={(e) => patchCaseStudy(patch, proj, { problem: e.target.value })}
                rows={3}
              />
            </Field>
            <Field label={t("caseStudy.approach")}>
              <Textarea
                value={proj.caseStudy?.approach ?? ""}
                onChange={(e) => patchCaseStudy(patch, proj, { approach: e.target.value })}
                rows={3}
              />
            </Field>
            <Field label={t("caseStudy.outcome")}>
              <Textarea
                value={proj.caseStudy?.outcome ?? ""}
                onChange={(e) => patchCaseStudy(patch, proj, { outcome: e.target.value })}
                rows={3}
              />
            </Field>
            <Field label={t("caseStudy.learning")} hint={t("caseStudy.learningHint")}>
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
        title={t("deleteProject.title")}
        description={t.rich("deleteProject.description", {
          name: () => (
            <span className="text-foreground font-medium">{proj.name || t("deleteProject.fallbackName")}</span>
          ),
        })}
        confirmLabel={t("deleteProject.confirmLabel")}
        busy={state === "saving"}
        onConfirm={remove}
      />
    </div>
  );
}

/** Back to the compact projects list. */
function BackLink() {
  const t = useTranslations("adminKnowledge");
  return (
    <Link
      href="/admin/knowledge/projects"
      aria-label={t("backToProjects")}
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
