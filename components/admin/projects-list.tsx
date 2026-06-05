"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";

import type { Project, ProjectStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EditorStatus } from "@/app/admin/_lib";
import { useKnowledgeEditor } from "@/components/admin/knowledge-chrome";

/** Status pill copy + tone, keyed by the project lifecycle (mirrors the site hero). */
const STATUS: Record<ProjectStatus, { label: string; className: string }> = {
  live: {
    label: "Live",
    className: "bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-400",
  },
  wip: {
    label: "In progress",
    className: "bg-amber-500/10 text-amber-700 ring-amber-500/20 dark:text-amber-400",
  },
  archived: {
    label: "Archived",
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
 * — icon/monogram + name + status badge + chevron — linking to its detail
 * editor. Reads `config.projects` from the Knowledge tab's shared editor context
 * (so it never races the header "Add"). The rich single-project form lives in
 * the detail page (project-detail-editor); this surface is just navigation.
 */
export function ProjectsList() {
  const { config, state, error } = useKnowledgeEditor();

  if (!config) return <EditorStatus state={state} error={error} />;

  if (config.projects.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        No projects yet — use <span className="text-foreground font-medium">Add</span> above.
      </p>
    );
  }

  return (
    <ul className="divide-border border-border divide-y overflow-hidden rounded-xl border">
      {config.projects.map((proj) => (
        <ProjectRow key={proj.slug} project={proj} />
      ))}
    </ul>
  );
}

function ProjectRow({ project }: { project: Project }) {
  const badge = project.status ? STATUS[project.status] : undefined;
  const name = project.name || "Untitled project";

  return (
    <li>
      <Link
        href={`/admin/knowledge/projects/${encodeURIComponent(project.slug)}`}
        className="hover:bg-accent/40 focus-visible:ring-ring/40 flex items-center gap-3 px-4 py-3 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset"
      >
        {project.iconPath ? (
          // eslint-disable-next-line @next/next/no-img-element -- owner-supplied data URL, no loader/domain config
          <img
            src={project.iconPath}
            alt=""
            aria-hidden
            width={36}
            height={36}
            className="size-9 shrink-0 rounded-lg object-cover"
          />
        ) : (
          <span
            aria-hidden
            className="bg-primary/10 text-primary ring-primary/15 flex size-9 shrink-0 items-center justify-center rounded-lg text-sm font-semibold ring-1"
          >
            {initials(name)}
          </span>
        )}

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
            {badge.label}
          </span>
        ) : null}

        <ChevronRight className="text-muted-foreground size-4 shrink-0" aria-hidden />
      </Link>
    </li>
  );
}
