"use client";

import { useEffect, useState } from "react";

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
 * It layers two sources of truth:
 *
 *   - Server-authoritative live counts via GET /api/usage (no-store), polled on
 *     a light interval so the numbers tick without a manual refresh. This is the
 *     visitor's *real* server-side consumption and the *site-wide* daily totals —
 *     the numbers the chat route actually enforces. On the PUBLIC page
 *     `openrouter` is always null (the owner's $ spend is never exposed here), so
 *     we never render dollars.
 *   - Device-local activity from localStorage (see lib/conversations/store):
 *     conversation count + total messages on this browser, and a fallback for the
 *     "messages today" headline if the /api/usage fetch fails.
 *
 * On the zero-database default the meter keeps only a rolling 24h window (no
 * persisted history), so there is no truthful 30-day chart to draw — we show the
 * live totals and say so, rather than fabricate a trend. Site-wide counts are
 * per server instance, so they are exact in dev / single-instance and approximate
 * across serverless lambdas; we flag that too.
 *
 * Everything degrades: a failed fetch falls back to localStorage + prop caps, a
 * zero/absent cap renders without a bar, and an empty store renders zeros —
 * never throws.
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
function resetLabel(resetAt: number): string {
  if (!Number.isFinite(resetAt) || resetAt <= 0) return "midnight";
  return new Date(resetAt).toLocaleTimeString("en-US", {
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
function fmt(n: number): string {
  return n.toLocaleString("en-US");
}

/** Compact integer for big counts, e.g. 21K / 2.0M — used for tokens. */
function fmtCompact(n: number): string {
  if (n >= 1_000_000) {
    const m = n / 1_000_000;
    return `${m % 1 === 0 ? m.toFixed(0) : m.toFixed(1)}M`;
  }
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`;
  return fmt(n);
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
  const live = useLiveUsage();
  const today = startOfToday();

  const totalTurns = conversations.reduce((n, c) => n + userTurns(c.messages), 0);
  const localTurnsToday = conversations
    .filter((c) => c.updatedAt >= today)
    .reduce((n, c) => n + userTurns(c.messages), 0);

  // Live caps back-stopped by the props (props win only until the fetch lands).
  const liveCaps = live?.caps ?? caps;
  const liveEnabled = live?.enabled ?? enabled;

  // Server-authoritative visitor count is the source of truth for the headline;
  // fall back to the device-local tally only when the fetch hasn't landed/failed.
  const visitorTurnsToday = live?.visitor.turns ?? localTurnsToday;

  // Site-wide totals are null until the fetch lands (then we show the bars).
  const siteTurns = live?.site.turns ?? null;
  const siteTokens = live?.site.tokens ?? null;

  // Pressure: the worst of the two site caps drives the Site-wide badge/dot.
  const sitePct =
    siteTurns !== null && siteTokens !== null
      ? Math.max(
          pctOf(siteTurns, liveCaps.siteDailyTurns),
          pctOf(siteTokens, liveCaps.siteDailyTokens),
        )
      : null;
  const siteAlert =
    liveEnabled && sitePct !== null ? capState(sitePct, false) : "ok";

  return (
    <Tabs defaultValue="personal" className="flex flex-col gap-6">
      <TabsList className="w-full sm:w-auto">
        <TabsTrigger value="personal" className="flex-1 sm:flex-none">
          Personal
        </TabsTrigger>
        <TabsTrigger value="site" className="flex-1 gap-1.5 sm:flex-none">
          Site-wide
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
              Your activity{" "}
              <span className="text-muted-foreground font-normal">
                {live ? "· this visitor" : "· this device"}
              </span>
            </h2>
            <MetricInfo
              content={
                live
                  ? "Your real server-side count today, as enforced by the chat route. Falls back to this browser's local tally if the live count is unavailable."
                  : "Counted from conversations stored in this browser. Other devices and incognito windows have their own count."
              }
            />
            {liveEnabled ? (
              <CapBadge
                state={capState(
                  pctOf(visitorTurnsToday, liveCaps.perVisitorDailyTurns),
                  visitorTurnsToday >= liveCaps.perVisitorDailyTurns &&
                    liveCaps.perVisitorDailyTurns > 0,
                )}
                className="ml-auto"
              />
            ) : null}
          </header>

          <BudgetRing
            used={visitorTurnsToday}
            cap={liveCaps.perVisitorDailyTurns}
            label="Messages today"
            sublabel={
              liveEnabled
                ? live
                  ? `Resets at ${resetLabel(live.visitor.resetAt)}, your local time.`
                  : "Resets at midnight, your local time."
                : "Limits are currently off for this site."
            }
          />

          {live && liveEnabled && !live.metered ? (
            <p className="text-muted-foreground/80 border-border/60 mt-5 rounded-xl border border-dashed px-3 py-2.5 text-xs leading-relaxed">
              <span className="text-foreground font-medium">
                You&apos;re not being metered.
              </span>{" "}
              Owner and trusted-IP requests don&apos;t count against the budget — and in
              local development everyone is treated as the owner, so this stays at zero.
              Deploy with an{" "}
              <code className="bg-muted rounded px-1 py-0.5 text-[11px]">ADMIN_TOKEN</code>{" "}
              set and real visitors will count here.
            </p>
          ) : null}
        </section>

        <section className="grid grid-cols-2 gap-3 sm:gap-4">
          <StatTile
            icon={
              <HugeiconsIcon icon={BubbleChatIcon} className="size-4" strokeWidth={1.5} />
            }
            value={conversations.length}
            label="Conversations"
          />
          <StatTile
            icon={
              <HugeiconsIcon icon={Message02Icon} className="size-4" strokeWidth={1.5} />
            }
            value={totalTurns}
            label="Total messages"
          />
        </section>

        <p className="text-muted-foreground/80 text-xs leading-relaxed">
          Conversations are stored only in this browser (localStorage) — nothing is
          sent to a server to track you, and clearing your site data resets these
          numbers.
        </p>
      </TabsContent>

      {/* ── Site-wide ────────────────────────────────────────────────────── */}
      <TabsContent value="site" className="flex flex-col gap-6">
        <CapCallout state={siteAlert} pct={sitePct} resetAt={live?.site.resetAt} />

        <section className="bg-card border-border/60 rounded-2xl border p-5 sm:p-6">
          <header className="mb-4 flex items-center gap-2">
            <h2 className="text-foreground text-sm font-medium">Site-wide today</h2>
            <MetricInfo content="Shared across every visitor on a rolling 24h window, vs the owner's daily budget. Enforced server-side in the chat route." />
          </header>

          {liveEnabled ? (
            <div className="space-y-4">
              {siteTurns !== null ? (
                <LimitLine
                  label="Messages"
                  tooltip="Total chat messages site-wide today, vs the cap."
                  used={siteTurns}
                  cap={liveCaps.siteDailyTurns}
                />
              ) : (
                <LimitRow
                  label="Messages / day"
                  tooltip="Total chat messages site-wide, vs the cap."
                  value={fmt(liveCaps.siteDailyTurns)}
                />
              )}
              {siteTokens !== null ? (
                <LimitLine
                  label="Tokens"
                  tooltip="The real cost ceiling — tokens spent across all visitors today, vs the owner's daily budget."
                  used={siteTokens}
                  cap={liveCaps.siteDailyTokens}
                  format={fmtCompact}
                />
              ) : (
                <LimitRow
                  label="Tokens / day"
                  tooltip="The real cost ceiling — the owner's daily token budget across all visitors."
                  value={fmtCompact(liveCaps.siteDailyTokens)}
                />
              )}

              <p className="text-muted-foreground/70 border-border/60 border-t pt-3 text-xs leading-relaxed">
                {live ? (
                  <>Resets at {resetLabel(live.site.resetAt)}. </>
                ) : null}
                {live && !live.metered
                  ? "Right now your own requests aren't metered (owner / local dev), so these can read zero until real visitors arrive. "
                  : ""}
                {live?.perInstance
                  ? "In production these counts are tracked per server instance, so the true total across all instances may be higher — the owner sees exact spend on their dashboard. "
                  : ""}
                A rolling 30-day history would need a persistent store, which isn&apos;t
                enabled on this deployment — so we show live totals rather than a chart.
              </p>
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">
              Usage limiting is currently disabled for this site.
            </p>
          )}
        </section>

        <p className="text-muted-foreground/80 rounded-xl border border-dashed px-3 py-2.5 text-xs leading-relaxed">
          This chat runs on the owner&apos;s own AI budget. The caps above keep it free
          and fast for everyone — when a cap trips, the chat pauses for everyone until
          the window resets, and visitors see:{" "}
          <span className="text-foreground">&ldquo;{limitMessage}&rdquo;</span>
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
      {reached ? "Cap reached" : "Cap approaching"}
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
            ? "Site-wide cap reached"
            : `${Math.round(pct)}% of today's site-wide budget consumed`}
        </span>
      </div>
      <p className="text-muted-foreground text-xs leading-relaxed">
        Anti-abuse ceilings shared across every visitor. When any daily cap trips,
        the chat goes offline for <em>everyone</em> until the rolling 24h window
        slides past it{resetAt ? ` (resets at ${resetLabel(resetAt)})` : ""} — your
        personal quota doesn&apos;t override the site-wide one.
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

/** A bar-backed limit line — used/cap with a tinted progress bar. */
function LimitLine({
  label,
  tooltip,
  used,
  cap,
  format = fmt,
}: {
  label: string;
  tooltip?: string;
  used: number;
  cap: number;
  format?: (n: number) => string;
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
            {format(displayUsed)} of {format(cap)}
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
