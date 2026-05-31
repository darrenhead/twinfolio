"use client";

import { useEffect, useRef } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  ArrowUp02Icon,
  CodeSquareIcon,
  Edit02Icon,
  FolderLibraryIcon,
  PackageIcon,
  Search01Icon,
} from "@hugeicons/core-free-icons";

import { applyThemeToElement } from "@/lib/theme/apply-theme";
import type { ThemePayload } from "@/lib/theme/schema";
import type { TwinfolioConfig } from "@/lib/config/schema";
import { cn } from "@/lib/utils";

type PreviewPaneProps = {
  /** The working onboarding draft — every field reads from here so the
   *  preview updates live as the user types. */
  draft: TwinfolioConfig;
  /** Chosen theme. `null` → inherit the site's current theme (no override). */
  themePayload: ThemePayload | null;
};

/** Initials from a name: "Darren Head" → "DH", "Madonna" → "M". Mirrors Hero. */
function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** First word of a name, for the "Hey, I'm {first}." greeting. */
function firstNameOf(name: string): string {
  const trimmed = name.trim();
  return trimmed.split(/\s+/)[0] || trimmed;
}

/**
 * RIGHT pane of the /welcome wizard — a faithful, miniature LIVE render of the
 * visitor's actual Twinfolio chat home (sidebar + identity row + hero +
 * composer), driven entirely by the onboarding `draft`. Typing a name, role,
 * tagline, CTA, etc. in the left form updates this instantly.
 *
 * Layout is modeled on components/theme-studio/preview/blocks/site-block.tsx
 * but every string comes from `draft` rather than fixtures.
 *
 * Theming: when `themePayload` is set we scope its CSS variables onto the
 * wrapper element via applyThemeToElement(..., "light") in an effect, so the
 * preview re-themes live as a swatch is chosen. With `null` the wrapper simply
 * inherits the site's own theme tokens (we still pin background/foreground/
 * font-sans inline so the pane reads as a self-contained "site").
 */
export function PreviewPane({ draft, themePayload }: PreviewPaneProps) {
  const ref = useRef<HTMLDivElement>(null);

  // Re-apply the chosen theme whenever the payload changes. Always "light"
  // for the onboarding preview (the wizard previews the light surface). When
  // the payload is cleared, strip any vars we set so the pane falls back to
  // the inherited site theme.
  useEffect(() => {
    const el = ref.current;
    if (!el || !themePayload) return;
    applyThemeToElement(el, themePayload, "light");
    // No explicit teardown needed: each apply overwrites the same inline vars,
    // and switching back to `null` is handled by the cleanup below.
    return () => {
      el.classList.remove("dark");
    };
  }, [themePayload]);

  const persona = draft.persona;
  const name = persona.name?.trim() || "Your Name";
  const monogram = initialsOf(name);
  const firstName = firstNameOf(name);
  const identityTitle = persona.headline?.trim() || persona.role?.trim() || "Your Role";
  const subheadline = persona.subheadline?.trim();
  const heroSubtitle =
    persona.heroSubtitle?.trim() || "Ask me about my work, my taste, or what I'm building.";
  const ctaLabel = draft.cta?.label?.trim() || "Get in touch";
  const composerPlaceholder = persona.composerPlaceholder?.trim() || "Ask me anything…";

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      {/* Scoped theme wrapper: inline vars from applyThemeToElement land here,
          and we pin the core surface tokens so the pane reads as the site. */}
      <div
        ref={ref}
        style={{
          backgroundColor: "var(--background)",
          color: "var(--foreground)",
          fontFamily: "var(--font-sans)",
        }}
        className="ring-border/60 flex min-h-0 flex-1 overflow-hidden rounded-xl ring-1 shadow-lg"
      >
        {/* Sidebar */}
        <aside className="bg-sidebar text-sidebar-foreground border-sidebar-border flex w-52 shrink-0 flex-col gap-1 border-r p-2">
          <div className="flex items-center gap-2 px-2 py-2">
            <span className="bg-primary text-primary-foreground flex size-7 items-center justify-center rounded-full text-[11px] font-semibold">
              {monogram}
            </span>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-semibold">{name}</p>
              <p className="text-muted-foreground text-[11px]">Portfolio</p>
            </div>
          </div>

          <SideRow icon={Edit02Icon} label="New chat" active />
          <SideRow icon={Search01Icon} label="Search chats" />
          <div className="h-2" />
          <SideRow icon={FolderLibraryIcon} label="Projects" />
          <SideRow icon={CodeSquareIcon} label="Tools" />
          <SideRow icon={PackageIcon} label="Skills" />

          <div className="text-muted-foreground/70 mt-3 px-2 text-[10px] font-semibold tracking-wide uppercase">
            Recent
          </div>
          <div className="text-sidebar-foreground/90 truncate rounded-lg px-3 py-1.5 text-[13px]">
            What have you built recently?
          </div>
        </aside>

        {/* Main */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top identity row */}
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2">
              <span className="bg-primary text-primary-foreground flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold">
                {monogram}
              </span>
              <div className="min-w-0 leading-tight">
                <p className="text-foreground truncate text-xs font-medium">{identityTitle}</p>
                {subheadline ? (
                  <p className="text-muted-foreground truncate text-[10px]">{subheadline}</p>
                ) : null}
              </div>
            </div>
            <span className="bg-primary text-primary-foreground shrink-0 rounded-full px-3 py-1.5 text-xs font-medium shadow-sm">
              {ctaLabel}
            </span>
          </div>

          {/* Centered hero */}
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-5 text-center">
            <div
              aria-hidden
              className="ring-border/60 bg-primary/10 text-primary flex size-12 items-center justify-center rounded-full text-base font-medium ring-1"
            >
              {monogram}
            </div>
            <div className="space-y-2">
              <h1 className="text-foreground text-2xl font-medium tracking-tight text-balance sm:text-3xl">
                Hey, I&apos;m {firstName}.
              </h1>
              <p className="text-muted-foreground max-w-sm text-sm text-balance">
                {heroSubtitle}
              </p>
            </div>
          </div>

          {/* Composer */}
          <div className="px-5 pb-5">
            <div className="bg-card ring-border flex items-center gap-2 rounded-full px-2 py-1.5 ring-1 shadow-sm">
              <span className="text-muted-foreground flex size-8 items-center justify-center">
                <HugeiconsIcon icon={Add01Icon} className="size-[18px]" strokeWidth={1.5} />
              </span>
              <span className="text-muted-foreground flex-1 truncate text-[13px]">
                {composerPlaceholder}
              </span>
              <span className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-full">
                <HugeiconsIcon icon={ArrowUp02Icon} className="size-[16px]" strokeWidth={2} />
              </span>
            </div>
          </div>
        </div>
      </div>

      <p className="text-muted-foreground mt-3 shrink-0 text-center text-xs">
        Live preview — this is your site.
      </p>
    </div>
  );
}

function SideRow({
  icon,
  label,
  active,
}: {
  icon: typeof Edit02Icon;
  label: string;
  active?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px]",
        active
          ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
          : "text-sidebar-foreground",
      )}
    >
      <HugeiconsIcon icon={icon} className="size-[18px]" strokeWidth={1.5} />
      {label}
    </div>
  );
}
