"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  ArrowUp02Icon,
  Edit02Icon,
  FolderLibraryIcon,
  Search01Icon,
} from "@hugeicons/core-free-icons";
import { useTranslations } from "next-intl";

import type { TwinfolioConfig } from "@/lib/config/schema";
import { cn } from "@/lib/utils";

type PreviewPaneProps = {
  /** The working onboarding draft — every field reads from here so the
   *  preview updates live as the user types. */
  draft: TwinfolioConfig;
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

/** Avatar: the uploaded image when present, else a monogram on the primary tint. */
function Avatar({
  avatar,
  monogram,
  className,
  textClassName,
}: {
  avatar: string;
  monogram: string;
  className: string;
  textClassName?: string;
}) {
  if (avatar) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatar}
        alt=""
        className={cn("shrink-0 rounded-full object-cover", className)}
      />
    );
  }
  return (
    <span
      className={cn(
        "bg-primary text-primary-foreground flex shrink-0 items-center justify-center rounded-full font-semibold",
        className,
        textClassName,
      )}
    >
      {monogram}
    </span>
  );
}

/**
 * RIGHT pane of the /welcome wizard — a faithful, miniature LIVE render of the
 * visitor's actual Twinfolio chat home (sidebar + identity row + hero +
 * composer), driven entirely by the onboarding `draft`. Borderless and
 * background-free: the whole /welcome surface adopts the chosen theme (the
 * wizard applies it to the document), so this reads as the real site rather
 * than a framed mock.
 */
export function PreviewPane({ draft }: PreviewPaneProps) {
  const t = useTranslations("onboarding");
  const persona = draft.persona;
  const name = persona.name?.trim() || t("preview.defaultName");
  const monogram = initialsOf(name);
  const firstName = firstNameOf(name);
  const avatar = persona.avatar?.trim() || "";
  const identityTitle = persona.headline?.trim() || persona.role?.trim() || t("preview.defaultRole");
  const subheadline = persona.subheadline?.trim();
  const heroSubtitle =
    persona.heroSubtitle?.trim() || t("preview.defaultHeroSubtitle");
  const ctaLabel = draft.cta?.label?.trim() || t("preview.defaultCtaLabel");
  const composerPlaceholder = persona.composerPlaceholder?.trim() || t("preview.defaultComposerPlaceholder");

  return (
    <div
      style={{
        backgroundColor: "var(--background)",
        color: "var(--foreground)",
        fontFamily: "var(--font-sans)",
      }}
      className="flex h-full min-h-0 w-full overflow-hidden rounded-xl"
    >
      {/* Sidebar */}
      <aside className="bg-sidebar text-sidebar-foreground border-sidebar-border flex w-52 shrink-0 flex-col gap-1 border-e p-2">
        <div className="flex items-center gap-2 px-2 py-2">
          <Avatar avatar={avatar} monogram={monogram} className="size-7 text-[11px]" />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-semibold">{name}</p>
            <p className="text-muted-foreground text-[11px]">{t("preview.portfolio")}</p>
          </div>
        </div>

        <SideRow icon={Edit02Icon} label={t("preview.newChat")} active />
        <SideRow icon={Search01Icon} label={t("preview.searchChats")} />
        <div className="h-2" />
        <SideRow icon={FolderLibraryIcon} label={t("preview.projects")} />

        <div className="text-muted-foreground/70 mt-3 px-2 text-[10px] font-semibold tracking-wide uppercase">
          {t("preview.recent")}
        </div>
        <div className="text-sidebar-foreground/90 truncate rounded-lg px-3 py-1.5 text-[13px]">
          {t("preview.recentChatExample")}
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top identity row */}
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <Avatar avatar={avatar} monogram={monogram} className="size-6 text-[10px]" />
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
          <Avatar
            avatar={avatar}
            monogram={monogram}
            className="size-12 text-base"
            textClassName="bg-primary/10 text-primary ring-border/60 ring-1"
          />
          <div className="space-y-2">
            <h1 className="text-foreground text-2xl font-medium tracking-tight text-balance sm:text-3xl">
              {t("preview.heroGreeting", { firstName })}
            </h1>
            <p className="text-muted-foreground max-w-sm text-sm text-balance">{heroSubtitle}</p>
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
