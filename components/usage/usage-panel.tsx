"use client";

import { useEffect, useState } from "react";

import { useFormatter, useTranslations } from "next-intl";

import { HugeiconsIcon } from "@hugeicons/react";
import {
  InformationCircleIcon,
  Message02Icon,
  BubbleChatIcon,
} from "@hugeicons/core-free-icons";

import { BudgetRing } from "@/components/usage/budget-ring";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useConversations } from "@/lib/conversations/store";
import { cn } from "@/lib/utils";

/**
 * /usage panel — adapted from darrenhead.com's UsagePanel: a Personal | Site-wide
 * tab split, a "CAP APPROACHING" pressure badge, a primary budget ring, and
 * tinted progress bars for each cap.
 *
 * Each number is shown from the source that's actually true for it — no database:
 *
 *   - PERSONAL ("your messages today") comes from THIS browser's localStorage
 *     (see lib/conversations/store): conversation count + messages on this device.
 *     Honest and accurate per-device; it doesn't sync across devices, and clearing
 *     site data resets it — which we say plainly.
 *   - SITE-WIDE is a public-safe budget gauge: `siteBudget.pctUsed` from
 *     GET /api/usage, derived server-side from the owner's OpenRouter spend vs. the
 *     key's limit. It's the one real, cross-instance "how close to the ceiling"
 *     signal — a PERCENTAGE only, never dollars. The configured daily caps are
 *     shown alongside as context. `openrouter` ($) is always null on the public
 *     page, so we never render dollars.
 *
 * On the zero-database default there's no persisted history, so there is no
 * truthful 30-day chart to draw — we show the live gauge and say so, rather than
 * fabricate a trend.
 *
 * Everything degrades: a failed fetch falls back to localStorage + prop caps, an
 * uncapped key hides the gauge and shows the static caps, and an empty store
 * renders zeros — never throws.
 */

export type UsageCaps = {
  perVisitorDailyTurns: number;
  siteDailyTurns: number;
  siteDailyTokens: number;
};

/** A server consumption snapshot — mirrors lib/usage/meter's UsageSnapshot. */
type UsageSnapshot = { turns: number; tokens: number; resetAt: number };

/**
 * Client-local mirror of the /api/usage contract (app/api/usage/route.ts). We
 * re-declare it here rather than import the route type, because that module is
 * server-only (runtime = "nodejs", pulls @/lib/config). `openrouter` is omitted
 * on purpose — it is always null on the public page and we never read $ spend.
 */
type LiveUsage = {
  enabled: boolean;
  caps: UsageCaps;
  site: UsageSnapshot;
  visitor: UsageSnapshot;
  perInstance: boolean;
  /** Public-safe % of the owner's AI budget used (no dollars). Null when uncapped/demo. */
  siteBudget: { pctUsed: number } | null;
  /** Whether THIS viewer's chats count against the caps (false = owner/bypass/dev). */
  metered: boolean;
};

/** % consumed against a cap (0–100, clamped). Returns 0 when there is no cap. */
function pctOf(used: number, cap: number): number {
  if (!(cap > 0)) return 0;
  return Math.min(100, (used / cap) * 100);
}

type CapState = "ok" | "approaching" | "reached";

/** Pressure state for a cap — mirrors the reachable thresholds of progressTone. */
function capState(pct: number, exhausted: boolean): CapState {
  if (exhausted || pct >= 100) return "reached";
  if (pct >= 70) return "approaching";
  return "ok";
}

/**
 * Fetch the server-authoritative usage on mount and poll it on a light interval
 * so the readout stays roughly live. Returns `null` until the first response
 * lands (or if it fails), so callers fall back to local/prop data.
 */
function useLiveUsage(): LiveUsage | null {
  const [live, setLive] = useState<LiveUsage | null>(null);

  useEffect(() => {
    let active = true;
    const load = () => {
      fetch("/api/usage", { cache: "no-store" })
        .then((res) => (res.ok ? (res.json() as Promise<LiveUsage>) : null))
        .then((data) => {
          if (active && data) setLive(data);
        })
        .catch(() => {
          /* degrade silently → local/prop fallback */
        });
    };
    load();
    const id = setInterval(load, 20_000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  return live;
}

/** Format a reset timestamp as a short local time, e.g. "midnight" / "12:00 AM". */
function resetLabel(
  resetAt: number,
  midnightLabel: string,
  format: ReturnType<typeof useFormatter>,
): string {
  if (!Number.isFinite(resetAt) || resetAt <= 0) return midnightLabel;
  return format.dateTime(new Date(resetAt), {
    hour: "numeric",
    minute: "2-digit",
  });
}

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

/** Plain grouped integer, e.g. 5,000. */
function fmt(n: number, format: ReturnType<typeof useFormatter>): string {
  return format.number(n);
}

/** Compact integer for big counts, e.g. 21K / 2.0M — used for tokens. */
function fmtCompact(n: number, format: ReturnType<typeof useFormatter>): string {
  if (n >= 1_000_000) {
    const m = n / 1_000_000;
    return `${m % 1 === 0 ? m.toFixed(0) : m.toFixed(1)}M`;
  }
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`;
  return fmt(n, format);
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
  const t = useTranslations("usage");
  const format = useFormatter();
  const conversations = useConversations();
  const live = useLiveUsage();
  const today = startOfToday();

  const totalTurns = conversations.reduce((n, c) => n + userTurns(c.messages), 0);
  const localTurnsToday = conversations
    .filter((c) => c.updatedAt >= today)
    .reduce((n, c) => n + userTurns(c.messages), 0);

  // Live caps back-stopped by the props (props win only until the fetch lands).
  const liveCaps = live?.caps ?? caps;
  const liveEnabled = live?.enabled ?? enabled;

  // PERSONAL is device-local: this browser's own tally is the honest source for
  // "your messages today" (the per-instance server count fragments across lambdas).
  const visitorTurnsToday = localTurnsToday;

  // SITE-WIDE pressure is driven by the real OpenRouter budget gauge (% of the
  // owner's spend limit used), null until the fetch lands or when the key is uncapped.
  const budgetPct = live?.siteBudget?.pctUsed ?? null;
  const siteAlert =
    liveEnabled && budgetPct !== null ? capState(budgetPct, false) : "ok";

  return (
    <Tabs defaultValue="personal" className="flex flex-col gap-6">
      <TabsList className="w-full sm:w-auto">
        <TabsTrigger value="personal" className="flex-1 sm:flex-none">
          {t("tabs.personal")}
        </TabsTrigger>
        <TabsTrigger value="site" className="flex-1 gap-1.5 sm:flex-none">
          {t("tabs.siteWide")}
          {siteAlert !== "ok" ? (
            <span
              aria-hidden
              className={cn(
                "size-1.5 rounded-full",
                siteAlert === "reached" ? "bg-rose-500" : "bg-amber-500",
              )}
            />
          ) : null}
        </TabsTrigger>
      </TabsList>

      {/* ── Personal ─────────────────────────────────────────────────────── */}
      <TabsContent value="personal" className="flex flex-col gap-8">
        <section className="bg-card border-border/60 rounded-2xl border p-5 sm:p-6">
          <header className="mb-5 flex items-center gap-2">
            <h2 className="text-foreground text-sm font-medium">
              {t("personal.activityTitle")}{" "}
              <span className="text-muted-foreground font-normal">
                {t("personal.activityScopeDevice")}
              </span>
            </h2>
            <MetricInfo content={t("personal.activityInfoLocal")} />
            {liveEnabled ? (
              <CapBadge
                state={capState(
                  pctOf(visitorTurnsToday, liveCaps.perVisitorDailyTurns),
                  visitorTurnsToday >= liveCaps.perVisitorDailyTurns &&
                    liveCaps.perVisitorDailyTurns > 0,
                )}
                className="ms-auto"
              />
            ) : null}
          </header>

          <BudgetRing
            used={visitorTurnsToday}
            cap={liveCaps.perVisitorDailyTurns}
            label={t("personal.messagesTodayLabel")}
            sublabel={
              liveEnabled
                ? t("personal.resetsAtMidnightLocal")
                : t("personal.limitsOff")
            }
          />
        </section>

        <section className="grid grid-cols-2 gap-3 sm:gap-4">
          <StatTile
            icon={
              <HugeiconsIcon icon={BubbleChatIcon} className="size-4" strokeWidth={1.5} />
            }
            value={conversations.length}
            label={t("personal.conversations")}
          />
          <StatTile
            icon={
              <HugeiconsIcon icon={Message02Icon} className="size-4" strokeWidth={1.5} />
            }
            value={totalTurns}
            label={t("personal.totalMessages")}
          />
        </section>

        <p className="text-muted-foreground/80 text-xs leading-relaxed">
          {t("personal.localStorageNote")}
        </p>
      </TabsContent>

      {/* ── Site-wide ────────────────────────────────────────────────────── */}
      <TabsContent value="site" className="flex flex-col gap-6">
        <CapCallout state={siteAlert} pct={budgetPct} />

        <section className="bg-card border-border/60 rounded-2xl border p-5 sm:p-6">
          <header className="mb-4 flex items-center gap-2">
            <h2 className="text-foreground text-sm font-medium">
              {t("site.title")}
            </h2>
            <MetricInfo content={t("site.titleInfo")} />
          </header>

          {liveEnabled ? (
            <div className="space-y-4">
              {budgetPct !== null ? <SiteBudgetBar pct={budgetPct} /> : null}

              {/* Configured daily ceilings — honest config facts, shown as context. */}
              <LimitRow
                label={t("site.messagesPerDayLabel")}
                tooltip={t("site.messagesPerDayTooltip")}
                value={fmt(liveCaps.siteDailyTurns, format)}
              />
              <LimitRow
                label={t("site.tokensPerDayLabel")}
                tooltip={t("site.tokensPerDayTooltip")}
                value={fmtCompact(liveCaps.siteDailyTokens, format)}
              />

              <p className="text-muted-foreground/70 border-border/60 border-t pt-3 text-xs leading-relaxed">
                {budgetPct === null ? `${t("site.noBudgetNote")} ` : ""}
                {t("site.noHistoryNote")}
              </p>
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">
              {t("site.limitingDisabled")}
            </p>
          )}
        </section>

        <p className="text-muted-foreground/80 rounded-xl border border-dashed px-3 py-2.5 text-xs leading-relaxed">
          {t.rich("site.budgetNote", {
            message: limitMessage,
            quoted: (chunks) => (
              <span className="text-foreground">&ldquo;{chunks}&rdquo;</span>
            ),
          })}
        </p>
      </TabsContent>
    </Tabs>
  );
}

// ─── Cap pressure badge + callout ─────────────────────────────────────

function CapBadge({
  state,
  className,
}: {
  state: CapState;
  className?: string;
}) {
  const t = useTranslations("usage");
  if (state === "ok") return null;
  const reached = state === "reached";
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase",
        reached
          ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
          : "bg-amber-500/15 text-amber-700 dark:text-amber-400",
        className,
      )}
    >
      {reached ? t("badge.reached") : t("badge.approaching")}
    </span>
  );
}

/** The amber/rose pressure card on the Site-wide tab. Hidden when there's room. */
function CapCallout({
  state,
  pct,
  resetAt,
}: {
  state: CapState;
  pct: number | null;
  resetAt?: number;
}) {
  const t = useTranslations("usage");
  const format = useFormatter();
  if (state === "ok" || pct === null) return null;
  const reached = state === "reached";
  return (
    <div
      className={cn(
        "rounded-2xl border px-5 py-4",
        reached
          ? "border-rose-500/30 bg-rose-500/5"
          : "border-amber-500/30 bg-amber-500/5",
      )}
    >
      <div className="mb-1.5 flex items-center gap-2">
        <CapBadge state={state} />
        <span className="text-foreground text-sm font-medium">
          {reached
            ? t("callout.reachedTitle")
            : t("callout.consumedTitle", { pct: Math.round(pct) })}
        </span>
      </div>
      <p className="text-muted-foreground text-xs leading-relaxed">
        {t.rich("callout.body", {
          resetSuffix: resetAt
            ? t("callout.resetSuffix", {
                time: resetLabel(resetAt, t("midnight"), format),
              })
            : "",
          everyone: (chunks) => <em>{chunks}</em>,
        })}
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
  const format = useFormatter();
  return (
    <div className="bg-card border-border/60 flex flex-col gap-2 rounded-2xl border p-4 sm:p-5">
      <span className="text-muted-foreground">{icon}</span>
      <span className="text-foreground text-2xl font-semibold tabular-nums">
        {format.number(value)}
      </span>
      <span className="text-muted-foreground text-xs">{label}</span>
    </div>
  );
}

// ─── Limit rows ───────────────────────────────────────────────────────

/** The site-wide budget gauge — % of the owner's AI budget used, tinted by pressure. */
function SiteBudgetBar({ pct }: { pct: number }) {
  const t = useTranslations("usage");
  const format = useFormatter();
  const clamped = Math.max(0, Math.min(100, pct));
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-foreground flex items-center gap-1.5 font-medium">
          {t("site.budgetLabel")}
          <MetricInfo content={t("site.budgetTooltip")} />
        </span>
        <span
          className={cn(
            "tabular-nums font-medium",
            clamped >= 100 ? "text-rose-600 dark:text-rose-400" : "text-foreground",
          )}
        >
          {format.number(clamped / 100, { style: "percent", maximumFractionDigits: 0 })}
        </span>
      </div>
      <div className="bg-muted h-1.5 w-full overflow-hidden rounded-full">
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-700 ease-out",
            progressTone(clamped),
          )}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}

/** A plain label → value limit row (no bar) — fallback before live data lands. */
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
    <div className="border-border/60 flex items-center justify-between gap-3 border-t pt-3 text-sm first:border-t-0 first:pt-0">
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
