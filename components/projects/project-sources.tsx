"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  BookOpen,
  ChevronRight,
  ExternalLink,
  FileText,
  Globe,
  Layers,
  MessageSquare,
  X,
  type LucideIcon,
} from "lucide-react";
import { HugeiconsIcon } from "@hugeicons/react";
import { GithubIcon } from "@hugeicons/core-free-icons";

import type { Project } from "@/lib/types";
import {
  deriveSources,
  type DerivedSource,
  type DerivedSourceKind,
  type ProjectFile,
} from "@/lib/projects/sources";
import { conversationHref, useConversations } from "@/lib/conversations/store";
import { cn } from "@/lib/utils";

/** Stable no-op subscription for the mount check (no external store to watch). */
const subscribeNoop = () => () => {};

const LUCIDE_ICON: Record<Exclude<DerivedSourceKind, "repo">, LucideIcon> = {
  site: Globe,
  casestudy: FileText,
  techstack: Layers,
  readme: BookOpen,
  file: FileText,
};

// Shared prose styling for rendered markdown previews (README + uploaded files).
const MARKDOWN_PROSE = cn(
  "prose prose-sm text-foreground max-w-none text-[15px] leading-7",
  "prose-headings:text-foreground prose-headings:font-semibold",
  "prose-headings:mt-6 prose-headings:mb-2 prose-headings:first:mt-0",
  "prose-h1:text-lg prose-h2:text-base prose-h3:text-base",
  "prose-p:my-3 prose-ul:my-3 prose-ol:my-3 prose-li:my-1",
  "prose-strong:text-foreground prose-strong:font-semibold",
  "prose-a:text-primary prose-a:underline-offset-2 hover:prose-a:opacity-80",
  "dark:prose-invert",
);

/**
 * The "Chats | Sources" section under the project composer (empty-state only).
 * Sources is a derived list — opening one (except GitHub, which opens
 * externally) slides in the preview sheet. Chats lists this project's saved
 * conversations. The whole section hides when there's nothing in either tab.
 */
export function ProjectSources({
  project,
  readme,
  files = [],
}: {
  project: Project;
  readme: string | null;
  files?: ProjectFile[];
}) {
  const t = useTranslations("projects");
  const format = useFormatter();
  const sources = useMemo(
    () => deriveSources(project, Boolean(readme), files),
    [project, readme, files],
  );
  const chats = useConversations().filter((c) => c.projectSlug === project.slug);

  const [tab, setTab] = useState<"sources" | "chats">(sources.length ? "sources" : "chats");
  const [open, setOpen] = useState<DerivedSource | null>(null);

  // Nothing to show — keep a bare project clean (just header + composer).
  if (sources.length === 0 && chats.length === 0) return null;

  return (
    <div className="flex flex-col gap-4">
      <nav className="border-border flex gap-1 border-b" aria-label={t("navLabel")}>
        <Tab label={t("tabs.chats")} active={tab === "chats"} onClick={() => setTab("chats")} count={chats.length} />
        <Tab label={t("tabs.sources")} active={tab === "sources"} onClick={() => setTab("sources")} count={sources.length} />
      </nav>

      {tab === "sources" ? (
        sources.length ? (
          <ul className="divide-border border-border divide-y overflow-hidden rounded-xl border">
            {sources.map((s) => (
              <li key={s.id}>
                <SourceRow source={s} onOpen={() => setOpen(s)} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground px-1 py-6 text-sm">{t("noSources")}</p>
        )
      ) : chats.length ? (
        <ul className="divide-border border-border divide-y overflow-hidden rounded-xl border">
          {chats.map((c) => (
            <li key={c.id}>
              <Link
                href={conversationHref({ id: c.id, projectSlug: project.slug })}
                className="hover:bg-accent/50 flex items-center gap-3 px-4 py-3 transition-colors"
              >
                <span className="bg-muted text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-lg">
                  <MessageSquare className="size-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="text-foreground block truncate text-sm font-medium">{c.title}</span>
                  <span className="text-muted-foreground block text-xs">{relativeTime(c.updatedAt, t, format)}</span>
                </span>
                <ChevronRight className="text-muted-foreground/60 size-4 shrink-0" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground px-1 py-6 text-sm">
          {t("noChats")}
        </p>
      )}

      <SourceSheet source={open} project={project} readme={readme} onClose={() => setOpen(null)} />
    </div>
  );
}

function Tab({
  label,
  active,
  onClick,
  count,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  count: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={cn(
        "-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium transition-colors",
        active
          ? "border-primary text-foreground"
          : "border-transparent text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
      {count > 0 ? (
        <span className="text-muted-foreground/70 text-xs tabular-nums">{count}</span>
      ) : null}
    </button>
  );
}

function SourceIcon({ kind }: { kind: DerivedSourceKind }) {
  if (kind === "repo") {
    return <HugeiconsIcon icon={GithubIcon} strokeWidth={1.75} className="size-4" />;
  }
  const Icon = LUCIDE_ICON[kind];
  return <Icon className="size-4" aria-hidden />;
}

function SourceRow({ source, onOpen }: { source: DerivedSource; onOpen: () => void }) {
  const inner = (
    <>
      <span className="bg-muted text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-lg">
        <SourceIcon kind={source.kind} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="text-foreground block truncate text-sm font-medium">{source.title}</span>
        {source.subtitle ? (
          <span className="text-muted-foreground block truncate text-xs">{source.subtitle}</span>
        ) : null}
      </span>
      {source.kind === "repo" ? (
        <ExternalLink className="text-muted-foreground/60 size-4 shrink-0" aria-hidden />
      ) : (
        <ChevronRight className="text-muted-foreground/60 size-4 shrink-0" aria-hidden />
      )}
    </>
  );

  const cls = "hover:bg-accent/50 flex w-full items-center gap-3 px-4 py-3 text-start transition-colors";

  // GitHub refuses framing — open it directly. Everything else previews in the sheet.
  if (source.kind === "repo" && source.url) {
    return (
      <a href={source.url} target="_blank" rel="noopener noreferrer" className={cls}>
        {inner}
      </a>
    );
  }
  return (
    <button type="button" onClick={onOpen} className={cls}>
      {inner}
    </button>
  );
}

/**
 * The preview sheet — slides in over the content from the right (a full-screen
 * sheet on mobile), dimming the page behind it. `site` embeds the live URL in
 * an iframe with an always-present "open directly" fallback for sites that
 * refuse framing; the rest render from the project / corpus.
 */
function SourceSheet({
  source,
  project,
  readme,
  onClose,
}: {
  source: DerivedSource | null;
  project: Project;
  readme: string | null;
  onClose: () => void;
}) {
  const t = useTranslations("projects");
  const reduce = useReducedMotion();
  // Portal to <body>: the empty-state chat surface animates with a `scale`
  // transform, which would otherwise trap this fixed overlay in its stacking
  // context (the sticky site header would paint over the sheet). Render
  // nothing until mounted so the portal never runs during SSR.
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );

  useEffect(() => {
    if (!source) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [source, onClose]);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {source ? (
        <motion.div
          key="source-sheet"
          className="fixed inset-0 z-50 flex justify-end"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          role="dialog"
          aria-modal="true"
          aria-label={source.title}
        >
          <button
            type="button"
            aria-label={t("close")}
            onClick={onClose}
            className="bg-foreground/20 absolute inset-0 backdrop-blur-[1px]"
          />
          <motion.aside
            className="bg-background border-border relative flex h-full w-full flex-col border-s shadow-xl sm:max-w-lg"
            initial={reduce ? false : { x: "100%" }}
            animate={{ x: 0 }}
            exit={reduce ? undefined : { x: "100%" }}
            transition={{ type: "tween", duration: 0.24, ease: [0.2, 0, 0, 1] }}
          >
            <header className="border-border flex shrink-0 items-center justify-between gap-2 border-b px-4 py-3">
              <h2 className="text-foreground truncate text-sm font-semibold">{source.title}</h2>
              <div className="flex items-center gap-1">
                {source.url ? (
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground hover:bg-accent hover:text-foreground inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors"
                  >
                    {t("open")}
                    <ExternalLink className="size-3.5" aria-hidden />
                  </a>
                ) : null}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={t("close")}
                  className="text-muted-foreground hover:bg-accent hover:text-foreground inline-flex size-7 items-center justify-center rounded-md transition-colors"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>
            </header>

            <SourceBody source={source} project={project} readme={readme} />
          </motion.aside>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

function SourceBody({
  source,
  project,
  readme,
}: {
  source: DerivedSource;
  project: Project;
  readme: string | null;
}) {
  const t = useTranslations("projects");
  if (source.kind === "site" && source.url) {
    const siteUrl = source.url;
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <iframe
          src={source.url}
          title={t("liveSiteTitle", { name: project.name })}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          className="min-h-0 w-full flex-1 border-0 bg-white"
        />
        <p className="text-muted-foreground/80 border-border shrink-0 border-t px-4 py-2 text-center text-xs">
          {t.rich("embedBlocked", {
            link: (chunks) => (
              <a
                href={siteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-foreground underline-offset-2 hover:underline"
              >
                {chunks}
              </a>
            ),
          })}
        </p>
      </div>
    );
  }

  if (source.kind === "casestudy" && project.caseStudy) {
    const cs = project.caseStudy;
    const sections: [string, string | undefined][] = [
      [t("caseStudy.problem"), cs.problem],
      [t("caseStudy.approach"), cs.approach],
      [t("caseStudy.outcome"), cs.outcome],
      [t("caseStudy.learning"), cs.learning],
    ];
    return (
      <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5">
        {sections
          .filter(([, body]) => Boolean(body))
          .map(([label, body]) => (
            <section key={label} className="space-y-1.5">
              <h3 className="text-muted-foreground/70 text-xs font-medium tracking-wide uppercase">
                {label}
              </h3>
              <p className="text-foreground/90 text-sm leading-relaxed">{body}</p>
            </section>
          ))}
      </div>
    );
  }

  if (source.kind === "techstack") {
    return (
      <div className="flex-1 overflow-y-auto px-4 py-5">
        <ul className="flex flex-wrap gap-2" aria-label={t("techStackLabel")}>
          {project.tags.map((tag) => (
            <li
              key={tag}
              className="border-border bg-card/60 text-foreground/80 rounded-full border px-3 py-1.5 text-sm"
            >
              {tag}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (source.kind === "readme" && readme) {
    return (
      <div className="flex-1 overflow-y-auto px-4 py-5">
        <div className={MARKDOWN_PROSE}>
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{readme}</ReactMarkdown>
        </div>
      </div>
    );
  }

  if (source.kind === "file") {
    return (
      <div className="flex-1 overflow-y-auto px-4 py-5">
        {source.text ? (
          <div className={MARKDOWN_PROSE}>
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{source.text}</ReactMarkdown>
          </div>
        ) : (
          <p className="text-muted-foreground text-sm leading-relaxed">
            {t.rich("fileNotPreviewable", {
              file: () => (
                <span className="text-foreground/80 font-mono text-[13px]">{source.subtitle}</span>
              ),
            })}
          </p>
        )}
      </div>
    );
  }

  return null;
}

/** Compact relative time: "just now", "5m ago", "3h ago", "2d ago", else a date. */
function relativeTime(
  ts: number,
  t: (key: string, values?: Record<string, number>) => string,
  format: ReturnType<typeof useFormatter>,
): string {
  const diff = Date.now() - ts;
  const m = Math.floor(diff / 60_000);
  if (m < 1) return t("time.justNow");
  if (m < 60) return t("time.minutesAgo", { count: m });
  const h = Math.floor(m / 60);
  if (h < 24) return t("time.hoursAgo", { count: h });
  const d = Math.floor(h / 24);
  if (d < 7) return t("time.daysAgo", { count: d });
  return format.dateTime(new Date(ts), { month: "short", day: "numeric" });
}
