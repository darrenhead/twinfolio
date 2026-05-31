"use client";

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

/**
 * "Site" preview — a faithful, miniature render of the actual Twinfolio chat
 * home (sidebar + hero + composer + a sample exchange). Built from the same
 * theme tokens as the real app, so it shows the visitor exactly what their
 * portfolio looks like under the current theme — not an abstract sandbox.
 */
export function SiteBlock() {
  return (
    <div className="p-4 sm:p-6">
      <div className="bg-background ring-border/60 mx-auto flex h-[560px] max-w-4xl overflow-hidden rounded-xl ring-1 shadow-lg">
        {/* Sidebar */}
        <aside className="bg-sidebar text-sidebar-foreground flex w-56 shrink-0 flex-col gap-1 border-r border-sidebar-border p-2">
          <div className="flex items-center gap-2 px-2 py-2">
            <span className="bg-primary text-primary-foreground flex size-7 items-center justify-center rounded-full text-[11px] font-semibold">
              AR
            </span>
            <div className="leading-tight">
              <p className="text-sm font-semibold">Alex Rivers</p>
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
          {/* Top bar */}
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="bg-primary text-primary-foreground flex size-6 items-center justify-center rounded-full text-[10px] font-semibold">
                AR
              </span>
              <div className="leading-tight">
                <p className="text-foreground text-xs font-medium">Product Engineer</p>
                <p className="text-muted-foreground text-[10px]">Full-stack · Design Systems · AI</p>
              </div>
            </div>
            <span className="bg-primary text-primary-foreground rounded-full px-3 py-1.5 text-xs font-medium shadow-sm">
              Get in touch
            </span>
          </div>

          {/* Conversation sample */}
          <div className="flex min-h-0 flex-1 flex-col justify-end gap-3 px-5 pb-3">
            <div className="flex justify-end">
              <div className="bg-muted text-foreground max-w-[70%] rounded-2xl px-3.5 py-2 text-[13px]">
                What have you built recently?
              </div>
            </div>
            <div className="text-foreground max-w-[85%] text-[13px] leading-relaxed">
              I&apos;ve been building <span className="font-medium">Twinfolio</span> — an open-source
              template that turns a portfolio into an AI chat that answers as you, grounded in your
              own story.{" "}
              <span className="text-primary align-super text-[10px]">[1]</span>
            </div>
          </div>

          {/* Composer */}
          <div className="px-5 pb-5">
            <div className="bg-card ring-border flex items-center gap-2 rounded-full px-2 py-1.5 ring-1 shadow-sm">
              <span className="text-muted-foreground flex size-8 items-center justify-center">
                <HugeiconsIcon icon={Add01Icon} className="size-[18px]" strokeWidth={1.5} />
              </span>
              <span className="text-muted-foreground flex-1 truncate text-[13px]">
                Ask me about my work, my taste, or what I&apos;m building…
              </span>
              <span className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-full">
                <HugeiconsIcon icon={ArrowUp02Icon} className="size-[16px]" strokeWidth={2} />
              </span>
            </div>
          </div>
        </div>
      </div>
      <p className="text-muted-foreground mt-3 text-center text-xs">
        A live preview of your portfolio under this theme.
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
      className={
        active
          ? "bg-sidebar-accent text-sidebar-accent-foreground flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium"
          : "text-sidebar-foreground flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px]"
      }
    >
      <HugeiconsIcon icon={icon} className="size-[18px]" strokeWidth={1.5} />
      {label}
    </div>
  );
}
