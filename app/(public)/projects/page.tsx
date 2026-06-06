import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { HugeiconsIcon } from "@hugeicons/react";
import { BubbleChatIcon } from "@hugeicons/core-free-icons";

import { config } from "@/lib/config";
import { cn } from "@/lib/utils";
import type { Project } from "@/lib/types";

export const metadata: Metadata = {
  title: "Projects",
  description: "Things I've built and shipped — a running list of my work.",
};

/**
 * `/projects` — portfolio listing.
 *
 * Server Component. Renders one chronological grid (newest first) of
 * `config.projects`. Adapted from darrenhead.com's grid look, minus the
 * Supabase access-gating, share dialogs, GitHub chart, and filters — this
 * template is single-tenant and fully config-driven.
 */
export default function ProjectsPage() {
  const t = useTranslations("projects");
  const projects = sortByYearDesc(config.projects);

  return (
    <main className="relative mx-auto flex w-full max-w-5xl flex-1 flex-col gap-12 px-4 py-10 sm:px-6 sm:py-16">
      <header className="flex flex-col gap-4">
        <h1 className="font-heading text-4xl font-semibold tracking-tight sm:text-5xl">
          {t("heading")}
        </h1>
        <p className="text-muted-foreground max-w-2xl text-base sm:text-lg">
          {t("intro")}
        </p>
      </header>

      <section aria-label={t("sectionLabel")} className="flex flex-col gap-4">
        {projects.length === 0 ? (
          <p className="text-muted-foreground py-8 text-center text-sm">
            {t("emptyState.before")}{" "}
            <code className="bg-muted rounded px-1 py-0.5 font-mono text-[0.85em]">
              twinfolio.json
            </code>{" "}
            {t("emptyState.after")}
          </p>
        ) : (
          <ul
            aria-label={t("listLabel")}
            className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
          >
            {projects.map((project) => (
              <li key={project.slug} className="flex">
                <ProjectCard project={project} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

function sortByYearDesc(list: Project[]): Project[] {
  // Stable sort: same-year ties preserve declared order. Undated projects
  // sink to the bottom of the feed.
  return list
    .map((project, index) => ({ project, index }))
    .sort((a, b) => {
      const ay = a.project.year ?? -Infinity;
      const by = b.project.year ?? -Infinity;
      if (ay !== by) return by - ay;
      return a.index - b.index;
    })
    .map(({ project }) => project);
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
}

function ProjectCard({ project }: { project: Project }) {
  const t = useTranslations("projects");
  const { slug, name, description, tags, year, iconPath } = project;
  const detailHref = `/projects/${slug}`;

  return (
    <article
      className={cn(
        "border-border bg-card group focus-within:border-foreground/20 focus-within:bg-accent/40 relative flex w-full flex-col gap-3 rounded-xl border p-5",
      )}
    >
      {/* Stretched link: covers the card so any card click navigates. The
          footer Visit pill sits above this via z-index. */}
      <Link
        href={detailHref}
        aria-label={t("chatAbout", { name })}
        className="focus-visible:outline-ring/40 absolute inset-0 z-0 rounded-xl focus-visible:outline-2"
      />

      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {iconPath ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={iconPath}
              alt=""
              aria-hidden
              width={40}
              height={40}
              className="size-10 shrink-0 rounded-lg object-cover"
            />
          ) : (
            <span
              aria-hidden
              className="bg-primary/10 text-primary ring-primary/15 flex size-10 shrink-0 items-center justify-center rounded-lg text-sm font-semibold ring-1"
            >
              {initials(name)}
            </span>
          )}
          <div className="flex min-w-0 flex-col gap-1">
            <h3 className="text-foreground truncate text-base font-medium">
              {name}
            </h3>
            {year ? (
              <span className="text-muted-foreground/80 text-xs tabular-nums">
                {year}
              </span>
            ) : null}
          </div>
        </div>
      </header>

      <p className="text-muted-foreground line-clamp-3 text-sm leading-relaxed">
        {description}
      </p>

      {tags.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5" aria-label={t("tagsLabel")}>
          {tags.map((tag) => (
            <li
              key={tag}
              className="bg-accent text-accent-foreground rounded-full px-2 py-0.5 text-xs"
            >
              {tag}
            </li>
          ))}
        </ul>
      ) : null}

      {/* Footer Visit pill. `aria-hidden` + `tabIndex={-1}` because the
          stretched-link sibling already exposes "Open {name}" to assistive
          tech and the keyboard tab order. `relative z-10` keeps it above the
          stretched-link overlay so the hover affordance reads clearly. */}
      <footer className="relative z-10 mt-auto flex items-center justify-end pt-2">
        <span
          aria-hidden
          className="bg-primary text-primary-foreground inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium"
        >
          <HugeiconsIcon icon={BubbleChatIcon} strokeWidth={1.75} className="size-4" />
          {t("chat")}
        </span>
      </footer>
    </article>
  );
}
