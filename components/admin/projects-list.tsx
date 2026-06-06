"use client";

import * as React from "react";
import Link from "next/link";
import { Loader2, MoreHorizontal, Pencil, PenLine, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";

import type { Project, ProjectStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EditorStatus } from "@/app/admin/_lib";
import { useKnowledgeEditor } from "@/components/admin/knowledge-chrome";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/** Status pill copy + tone, keyed by the project lifecycle (mirrors the site hero). */
const STATUS: Record<ProjectStatus, { labelKey: string; className: string }> = {
  live: {
    labelKey: "status.live",
    className: "bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-400",
  },
  wip: {
    labelKey: "status.wip",
    className: "bg-amber-500/10 text-amber-700 ring-amber-500/20 dark:text-amber-400",
  },
  archived: {
    labelKey: "status.archived",
    className: "bg-muted text-muted-foreground ring-border",
  },
};

/** Up-to-two-letter monogram ("The Predictive Mind" → "TM"). */
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
}

/**
 * The compact Projects list (Knowledge → Projects tab). Each project is one row
 * — icon/monogram + name + status badge — linking to its detail editor, with a
 * per-row menu to Open, Rename (inline), or Delete (confirmed). Reads + writes
 * `config.projects` through the Knowledge tab's shared editor context, so it
 * never races the header "Add".
 *
 * Rename here changes the display NAME only and leaves the slug (the permalink)
 * untouched, so a project's URL and its corpus files (`project-<slug>.*`) never
 * orphan. Slug changes live in the detail editor, which knows the lock state.
 */
export function ProjectsList() {
  const t = useTranslations("adminKnowledge");
  const { config, state, error, save } = useKnowledgeEditor();

  // Inline rename: which slug is being renamed, its draft name, and save-busy.
  const [renaming, setRenaming] = React.useState<string | null>(null);
  const [renameDraft, setRenameDraft] = React.useState("");
  const [savingRename, setSavingRename] = React.useState(false);
  // The project awaiting delete confirmation (drives the AlertDialog).
  const [pendingDelete, setPendingDelete] = React.useState<Project | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const cancelRename = React.useCallback(() => {
    setRenaming(null);
    setRenameDraft("");
  }, []);

  const commitRename = React.useCallback(
    async (slug: string) => {
      if (!config) return;
      const proj = config.projects.find((p) => p.slug === slug);
      const name = renameDraft.trim();
      // No-op (empty or unchanged) just closes the editor.
      if (!proj || !name || name === proj.name) {
        cancelRename();
        return;
      }
      const next = {
        ...config,
        projects: config.projects.map((p) => (p.slug === slug ? { ...p, name } : p)),
      };
      setSavingRename(true);
      const ok = await save(next);
      setSavingRename(false);
      if (ok) cancelRename();
    },
    [config, renameDraft, save, cancelRename],
  );

  const confirmDelete = React.useCallback(async () => {
    if (!config || !pendingDelete) return;
    const next = {
      ...config,
      projects: config.projects.filter((p) => p.slug !== pendingDelete.slug),
    };
    setDeleting(true);
    const ok = await save(next);
    setDeleting(false);
    if (ok) setPendingDelete(null);
  }, [config, pendingDelete, save]);

  if (!config) return <EditorStatus state={state} error={error} />;

  if (config.projects.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        {t.rich("projectsEmpty", {
          add: (chunks) => <span className="text-foreground font-medium">{chunks}</span>,
        })}
      </p>
    );
  }

  return (
    <>
      <ul className="divide-border border-border divide-y overflow-hidden rounded-xl border">
        {config.projects.map((proj) => (
          <ProjectRow
            key={proj.slug}
            project={proj}
            renaming={renaming === proj.slug}
            renameDraft={renameDraft}
            savingRename={savingRename}
            onRenameDraftChange={setRenameDraft}
            onRenameStart={() => {
              setRenaming(proj.slug);
              setRenameDraft(proj.name);
            }}
            onRenameCommit={() => void commitRename(proj.slug)}
            onRenameCancel={cancelRename}
            onDelete={() => setPendingDelete(proj)}
          />
        ))}
      </ul>

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title={t("deleteProject.title")}
        description={t.rich("deleteProject.description", {
          name: () => (
            <span className="text-foreground font-medium">
              {pendingDelete?.name || t("deleteProject.fallbackName")}
            </span>
          ),
        })}
        confirmLabel={t("delete")}
        busy={deleting}
        onConfirm={() => void confirmDelete()}
      />
    </>
  );
}

/** The icon/monogram chip shown at the start of a project row. */
function ProjectIcon({ project, name }: { project: Project; name: string }) {
  if (project.iconPath) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- owner-supplied data URL, no loader/domain config
      <img
        src={project.iconPath}
        alt=""
        aria-hidden
        width={36}
        height={36}
        className="size-9 shrink-0 rounded-lg object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden
      className="bg-primary/10 text-primary ring-primary/15 flex size-9 shrink-0 items-center justify-center rounded-lg text-sm font-semibold ring-1"
    >
      {initials(name)}
    </span>
  );
}

function ProjectRow({
  project,
  renaming,
  renameDraft,
  savingRename,
  onRenameDraftChange,
  onRenameStart,
  onRenameCommit,
  onRenameCancel,
  onDelete,
}: {
  project: Project;
  renaming: boolean;
  renameDraft: string;
  savingRename: boolean;
  onRenameDraftChange: (value: string) => void;
  onRenameStart: () => void;
  onRenameCommit: () => void;
  onRenameCancel: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("adminKnowledge");
  const badge = project.status ? STATUS[project.status] : undefined;
  const name = project.name || t("untitledProject");
  const href = `/admin/knowledge/projects/${encodeURIComponent(project.slug)}`;

  if (renaming) {
    return (
      <li className="flex items-center gap-2 px-4 py-2.5">
        <ProjectIcon project={project} name={name} />
        <Input
          value={renameDraft}
          onChange={(e) => onRenameDraftChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") onRenameCommit();
            if (e.key === "Escape") onRenameCancel();
          }}
          disabled={savingRename}
          autoFocus
          aria-label={t("renameAria", { name })}
          placeholder={t("projectNamePlaceholder")}
          className="h-8 min-w-0 flex-1"
        />
        <Button
          type="button"
          size="sm"
          onClick={onRenameCommit}
          disabled={savingRename || !renameDraft.trim()}
        >
          {savingRename ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          {t("save")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={onRenameCancel}
          disabled={savingRename}
        >
          {t("cancel")}
        </Button>
      </li>
    );
  }

  return (
    <li className="hover:bg-accent/40 flex items-center gap-1 transition-colors">
      <Link
        href={href}
        className="focus-visible:ring-ring/40 flex min-w-0 flex-1 items-center gap-3 px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-inset"
      >
        <ProjectIcon project={project} name={name} />
        <span
          className={cn(
            "min-w-0 flex-1 truncate text-sm font-medium",
            project.name ? "text-foreground" : "text-muted-foreground italic",
          )}
        >
          {name}
        </span>
        {badge ? (
          <span
            className={cn(
              "inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase ring-1",
              badge.className,
            )}
          >
            {t(badge.labelKey)}
          </span>
        ) : null}
      </Link>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={t("actionsForAria", { name })}
            className="text-muted-foreground hover:text-foreground hover:bg-accent me-2 inline-flex size-8 shrink-0 items-center justify-center rounded-md transition-colors"
          >
            <MoreHorizontal className="size-4" aria-hidden />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem asChild>
            <Link href={href}>
              <Pencil className="size-4" aria-hidden />
              {t("rowActions.open")}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={onRenameStart}>
            <PenLine className="size-4" aria-hidden />
            {t("rowActions.rename")}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={onDelete}>
            <Trash2 className="size-4" aria-hidden />
            {t("rowActions.delete")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}
