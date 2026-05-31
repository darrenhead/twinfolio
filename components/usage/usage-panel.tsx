"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import {
  InformationCircleIcon,
  Message02Icon,
  BubbleChatIcon,
} from "@hugeicons/core-free-icons";

import { BudgetRing } from "@/components/usage/budget-ring";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useConversations } from "@/lib/conversations/store";
import { cn } from "@/lib/utils";

/**
 * /usage panel — adapted from darrenhead.com's UsagePanel look (rounded-2xl
 * cards, a primary budget visual with the three-state progress tone, secondary
 * stat tiles, and a "Daily limits" section) but driven entirely by the
 * template's *local* data: there is no Supabase snapshot, no polling, no auth.
 *
 *   - "Messages today" comes from the visitor's own conversations in
 *     localStorage (see lib/conversations/store), counting user-role turns
 *     whose conversation was touched since the start of today.
 *   - The caps come from config.usage (passed in as props by the server page).
 *
 * Everything degrades: a zero/absent cap renders without a bar, and an empty
 * store renders zeros — never throws.
 */

export type UsageCaps = {
  perVisitorDailyTurns: number;
  siteDailyTurns: number;
  siteDailyTokens: number;
};

/** Three-state progress tint — matches darrenhead's `progressTone`. */
function progressTone(pct: number): string {
  if (pct >= 90) return "bg-rose-500";
  if (pct >= 70) return "bg-amber-500";
  return "bg-emerald-500";
}

function startOfToday(): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Count user-authored turns in a conversation. */
function userTurns(messages: { role: string }[]): number {
  return messages.filter((m) => m.role === "user").length;
}

function fmt(n: number): string {
  return n.toLocaleString("en-US");
}

export function UsagePanel({
  caps,
  enabled,
  limitMessage,
}: {
  caps: UsageCaps;
  enabled: boolean;
  limitMessage: string;
}) {
  const conversations = useConversations();
  const today = startOfToday();

  const totalTurns = conversations.reduce((n, c) => n + userTurns(c.messages), 0);
  const turnsToday = conversations
    .filter((c) => c.updatedAt >= today)
    .reduce((n, c) => n + userTurns(c.messages), 0);

  return (
    <div className="flex flex-col gap-8">
      {/* Primary budget — "messages today / cap" hero, the most concrete unit
          of interaction. Mirrors darrenhead's HeroRow card. */}
      <section className="bg-card border-border/60 rounded-2xl border p-5 sm:p-6">
        <header className="mb-5 flex items-center gap-1.5">
          <h2 className="text-foreground text-sm font-medium">
            Your activity{" "}
            <span className="text-muted-foreground font-normal">
              · this device
            </span>
          </h2>
          <MetricInfo content="Counted from conversations stored in this browser. Other devices and incognito windows have their own count." />
        </header>

        <BudgetRing
          used={turnsToday}
          cap={caps.perVisitorDailyTurns}
          label="Messages today"
          sublabel={
            enabled
              ? "Resets at midnight, your local time."
              : "Limits are currently off for this site."
          }
        />
      </section>

      {/* Secondary stat tiles — conversations + total messages on this device.
          The grid + tabular-nums echoes darrenhead's RollingStat row. */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4">
        <StatTile
          icon={
            <HugeiconsIcon
              icon={BubbleChatIcon}
              className="size-4"
              strokeWidth={1.5}
            />
          }
          value={conversations.length}
          label="Conversations"
        />
        <StatTile
          icon={
            <HugeiconsIcon
              icon={Message02Icon}
              className="size-4"
              strokeWidth={1.5}
            />
          }
          value={totalTurns}
          label="Total messages"
        />
      </section>

      {/* Daily limits — the cap reference, styled as darrenhead's per-surface
          card with a tinted bar for the visitor's own daily cap. */}
      <section className="bg-card border-border/60 rounded-2xl border p-5 sm:p-6">
        <header className="mb-4 flex items-center gap-1.5">
          <h2 className="text-foreground text-sm font-medium">Daily limits</h2>
          <MetricInfo content="Ceilings that keep the owner's AI budget under control. The per-visitor cap is the one you'll feel; the site-wide caps protect everyone collectively." />
        </header>

        {enabled ? (
          <div className="space-y-4">
            <LimitLine
              label="Your messages"
              tooltip="Per-visitor daily cap — the limit applied to this device."
              used={turnsToday}
              cap={caps.perVisitorDailyTurns}
            />
            <LimitRow
              label="Site-wide messages / day"
              tooltip="Shared across every visitor. Enforced server-side in the chat route."
              value={fmt(caps.siteDailyTurns)}
            />
            <LimitRow
              label="Site-wide tokens / day"
              tooltip="The real cost ceiling — the owner's daily token budget across all visitors."
              value={fmt(caps.siteDailyTokens)}
            />
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">
            Usage limiting is currently disabled for this site.
          </p>
        )}

        <p className="text-muted-foreground/80 mt-5 rounded-xl border border-dashed px-3 py-2.5 text-xs leading-relaxed">
          This chat runs on the owner&apos;s own AI budget. The caps above keep
          it free and fast for everyone — when the budget is spent you&apos;ll
          see:{" "}
          <span className="text-foreground">&ldquo;{limitMessage}&rdquo;</span>
        </p>
      </section>

      {/* Privacy footnote — device-local emphasis. */}
      <p className="text-muted-foreground/80 text-xs leading-relaxed">
        Conversations are stored only in this browser (localStorage) — nothing
        is sent to a server to track you, and clearing your site data resets
        these numbers.
      </p>
    </div>
  );
}

// ─── Stat tile ────────────────────────────────────────────────────────

function StatTile({
  icon,
  value,
  label,
}: {
  icon: React.ReactNode;
  value: number;
  label: string;
}) {
  return (
    <div className="bg-card border-border/60 flex flex-col gap-2 rounded-2xl border p-4 sm:p-5">
      <span className="text-muted-foreground">{icon}</span>
      <span className="text-foreground text-2xl font-semibold tabular-nums">
        {value}
      </span>
      <span className="text-muted-foreground text-xs">{label}</span>
    </div>
  );
}

// ─── Limit rows ───────────────────────────────────────────────────────

/** A bar-backed limit line — used for the visitor's own daily cap. */
function LimitLine({
  label,
  tooltip,
  used,
  cap,
}: {
  label: string;
  tooltip?: string;
  used: number;
  cap: number;
}) {
  const hasCap = cap > 0;
  const displayUsed = hasCap ? Math.min(used, cap) : used;
  const pct = hasCap ? Math.min(100, (displayUsed / cap) * 100) : 0;
  const pctRounded = Math.round(pct);
  const exhausted = hasCap && used >= cap;

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <dt className="text-foreground flex items-center gap-1.5 font-medium">
          {label}
          {tooltip ? <MetricInfo content={tooltip} /> : null}
        </dt>
        <dd className="text-muted-foreground tabular-nums">
          <span
            className={cn(
              "font-medium",
              exhausted ? "text-rose-600 dark:text-rose-400" : "text-foreground",
            )}
          >
            {fmt(displayUsed)} of {fmt(cap)}
          </span>
          {hasCap ? (
            <span className="text-muted-foreground/70"> · {pctRounded}%</span>
          ) : null}
        </dd>
      </div>
      {hasCap ? (
        <div className="bg-muted h-1.5 w-full overflow-hidden rounded-full">
          <div
            className={cn(
              "h-full rounded-full transition-[width] duration-700 ease-out",
              progressTone(pct),
            )}
            style={{ width: `${pct}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}

/** A plain label → value limit row (no bar) for site-wide caps. */
function LimitRow({
  label,
  tooltip,
  value,
}: {
  label: string;
  tooltip?: string;
  value: string;
}) {
  return (
    <div className="border-border/60 flex items-center justify-between gap-3 border-t pt-3 text-sm">
      <span className="text-muted-foreground flex items-center gap-1.5">
        {label}
        {tooltip ? <MetricInfo content={tooltip} /> : null}
      </span>
      <span className="text-foreground font-medium tabular-nums">{value}</span>
    </div>
  );
}

// ─── Tooltip helper ───────────────────────────────────────────────────

function MetricInfo({ content }: { content: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={content}
          className="text-muted-foreground/70 hover:text-foreground inline-flex cursor-help transition"
        >
          <HugeiconsIcon
            icon={InformationCircleIcon}
            className="size-3.5"
            strokeWidth={1.5}
          />
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs text-xs">
        {content}
      </TooltipContent>
    </Tooltip>
  );
}
