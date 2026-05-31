import type { Metadata } from "next";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import type { IconSvgElement } from "@hugeicons/react";
import {
  ArrowRight02Icon,
  PaintBoardIcon,
  DashboardSquareSettingIcon,
  AiBrain01Icon,
} from "@hugeicons/core-free-icons";

import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Tools",
  description:
    "The built-in studios that ship with this template — for shaping the look and the story behind the twin.",
};

type ToolEntry = {
  slug: string;
  name: string;
  description: string;
  icon: IconSvgElement;
  href: string;
};

/**
 * `/tools` — catalog of the template's built-in studios. Static and
 * config-light: these point at the bundled /admin surfaces. Same card
 * vocabulary as darrenhead.com's tools grid (tinted icon tile, "Live" pill,
 * stretched-link launcher pill), adapted to the template's own surfaces.
 */
const tools: ToolEntry[] = [
  {
    slug: "theme-studio",
    name: "Theme Studio",
    description:
      "Dial in the palette, typography, and radius from a prompt or by hand, then preview light and dark before you commit. Your tokens, your taste.",
    icon: PaintBoardIcon,
    href: "/admin/theme",
  },
  {
    slug: "admin-studio",
    name: "Admin Studio",
    description:
      "Edit your persona, projects, models, and corpus from one place. Everything writes back to twinfolio.json — no code, no redeploy to tweak.",
    icon: DashboardSquareSettingIcon,
    href: "/admin",
  },
  {
    slug: "corpus-studio",
    name: "Corpus Studio",
    description:
      "Drop your real story into the content folder and sync it to the retrieval store, so the twin answers grounded in your actual work.",
    icon: AiBrain01Icon,
    href: "/admin/corpus",
  },
];

export default function ToolsPage() {
  return (
    <main className="relative mx-auto flex w-full max-w-5xl flex-1 flex-col gap-12 px-4 py-10 sm:px-6 sm:py-16">
      <header className="flex flex-col gap-4">
        <h1 className="font-heading text-4xl font-semibold tracking-tight sm:text-5xl">
          Tools
        </h1>
        <p className="text-muted-foreground max-w-2xl text-base sm:text-lg">
          The built-in studios that ship with this template — for shaping the
          look and the story behind the twin.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {tools.map((tool) => (
          <ToolCard key={tool.slug} tool={tool} />
        ))}
      </div>
    </main>
  );
}

function ToolCard({ tool }: { tool: ToolEntry }) {
  const { name, description, icon, href } = tool;
  return (
    <article
      className={cn(
        "group border-border bg-card hover:border-foreground/20 relative flex flex-col gap-5 overflow-hidden rounded-2xl border p-6 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/5",
      )}
    >
      <div
        aria-hidden
        className="via-foreground/25 pointer-events-none absolute inset-x-0 -top-px h-px bg-gradient-to-r from-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />

      <div className="flex items-start justify-between gap-3">
        <div className="bg-primary/10 text-primary ring-primary/15 group-hover:bg-primary/15 flex size-12 shrink-0 items-center justify-center rounded-2xl ring-1 transition-colors">
          <HugeiconsIcon icon={icon} className="size-6" strokeWidth={1.5} />
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
          <span className="relative flex size-1.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500/60" />
            <span className="relative inline-flex size-1.5 rounded-full bg-emerald-500" />
          </span>
          Built in
        </span>
      </div>

      <div className="min-w-0 flex-1 space-y-1.5">
        <h2 className="text-foreground text-lg font-semibold leading-tight tracking-tight">
          {name}
        </h2>
        <p className="text-muted-foreground text-sm leading-relaxed">
          {description}
        </p>
      </div>

      {/* `after:absolute after:inset-0` stretches the link over the whole
          (relative) card, so the entire card is the click target. */}
      <Link
        href={href}
        className="bg-accent/50 hover:bg-accent text-foreground focus-visible:ring-ring mt-auto flex items-center justify-between gap-3 rounded-xl border border-transparent px-4 py-2.5 text-left text-sm font-medium transition-colors after:absolute after:inset-0 after:content-[''] focus-visible:ring-2 focus-visible:outline-none"
      >
        <span className="relative line-clamp-1 flex-1">Open {name}</span>
        <span className="bg-primary text-primary-foreground group-hover:bg-primary/90 relative flex size-7 shrink-0 items-center justify-center rounded-full transition-colors">
          <HugeiconsIcon
            icon={ArrowRight02Icon}
            className="size-3.5"
            strokeWidth={2}
          />
        </span>
      </Link>
    </article>
  );
}
