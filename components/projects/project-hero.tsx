import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowUpRight01Icon, GithubIcon } from "@hugeicons/core-free-icons";
import { useTranslations } from "next-intl";

import type { Project, ProjectStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Status pill tone + i18n label key, keyed by the project lifecycle. */
const STATUS: Record<ProjectStatus, { labelKey: string; className: string }> = {
  live: {
    labelKey: "statusLive",
    className: "bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-400",
  },
  wip: {
    labelKey: "statusWip",
    className: "bg-amber-500/10 text-amber-700 ring-amber-500/20 dark:text-amber-400",
  },
  archived: {
    labelKey: "statusArchived",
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
 * The rich, left-aligned project header on a project landing page — logo,
 * title, year, status, lede, primary CTA, and a "Built with" row. Every
 * element is conditional, so a project with only a name + description still
 * renders cleanly (no empty CTAs / chips).
 */
export function ProjectHero({ project }: { project: Project }) {
  const t = useTranslations("projects");
  const { name, description, tags, links, year, status, iconPath } = project;
  const badge = status ? STATUS[status] : undefined;

  return (
    <div className="flex flex-col gap-5 text-start">
      <div className="flex items-center gap-4">
        {iconPath ? (
          // eslint-disable-next-line @next/next/no-img-element -- owner-supplied path, no loader/domain config
          <img
            src={iconPath}
            alt=""
            aria-hidden
            width={56}
            height={56}
            className="size-12 shrink-0 rounded-xl object-cover md:size-14"
          />
        ) : (
          <span
            aria-hidden
            className="bg-primary/10 text-primary ring-primary/15 flex size-12 shrink-0 items-center justify-center rounded-xl text-lg font-semibold ring-1 md:size-14"
          >
            {initials(name)}
          </span>
        )}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="font-heading text-foreground text-3xl font-medium tracking-tight sm:text-4xl">
            {name}
          </h1>
          {year ? (
            <span className="text-muted-foreground/80 text-sm tabular-nums">{year}</span>
          ) : null}
          {badge ? (
            <span
              className={cn(
                "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase ring-1",
                badge.className,
              )}
            >
              {t(badge.labelKey)}
            </span>
          ) : null}
        </div>
      </div>

      {description ? (
        <p className="text-muted-foreground dark:text-foreground/80 max-w-2xl text-base leading-relaxed sm:text-lg">
          {description}
        </p>
      ) : null}

      {links?.live || links?.repo ? (
        <div className="flex flex-wrap items-center gap-2">
          {links?.live ? (
            <a
              href={links.live}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-colors"
            >
              {t("heroVisitSite")}
              <HugeiconsIcon icon={ArrowUpRight01Icon} strokeWidth={1.75} className="size-4" />
            </a>
          ) : null}
          {links?.repo ? (
            <a
              href={links.repo}
              target="_blank"
              rel="noopener noreferrer"
              className="border-border hover:bg-muted inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition-colors"
            >
              <HugeiconsIcon icon={GithubIcon} strokeWidth={1.75} className="size-4" />
              {t("heroCode")}
            </a>
          ) : null}
        </div>
      ) : null}

      {tags.length > 0 ? (
        <div className="flex flex-col gap-2">
          <span className="text-muted-foreground/70 text-xs font-medium tracking-wide uppercase">
            {t("heroBuiltWith")}
          </span>
          <ul className="flex flex-wrap gap-1.5" aria-label={t("heroBuiltWith")}>
            {tags.map((tag) => (
              <li
                key={tag}
                className="border-border bg-card/60 text-foreground/80 rounded-full border px-2.5 py-1 text-xs"
              >
                {tag}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
