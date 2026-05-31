import type { ReactNode } from "react";

import {
  PreviewBadge,
  PreviewButton,
  PreviewCard,
  PreviewCardDescription,
  PreviewCardHeader,
  PreviewCardTitle,
  PreviewSeparator,
} from "@/components/theme-studio/preview/primitives";

/**
 * "Dashboard" preview block. KPI tiles + a stacked-bar chart + an activity
 * table — the standard surface for checking how the theme reads under dense,
 * data-heavy layouts. Exercises chart-1..3, accent, and destructive tokens.
 */
export function DashboardBlock() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Dashboard</h2>
          <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>
            Live performance across your projects.
          </p>
        </div>
        <div className="flex gap-2">
          <PreviewButton variant="outline" size="sm">
            Export
          </PreviewButton>
          <PreviewButton size="sm">New report</PreviewButton>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <KpiTile label="Visitors" value="12,394" delta="+12.4%" />
        <KpiTile label="Sign-ups" value="824" delta="+4.2%" />
        <KpiTile label="MRR" value="$8,210" delta="+18.7%" />
        <KpiTile label="Churn" value="1.2%" delta="-0.4%" negative />
      </div>

      <PreviewCard className="gap-6">
        <PreviewCardHeader>
          <PreviewCardTitle>Acquisition</PreviewCardTitle>
          <PreviewCardDescription>
            Sessions by channel over the last 30 days.
          </PreviewCardDescription>
        </PreviewCardHeader>

        <BarStack />
      </PreviewCard>

      <PreviewCard className="gap-0">
        <PreviewCardHeader className="px-5 py-4">
          <PreviewCardTitle>Recent activity</PreviewCardTitle>
        </PreviewCardHeader>
        <PreviewSeparator />
        <div className="flex flex-col">
          <ActivityRow
            who="Olivia Martin"
            what="Created a new theme"
            badge={<PreviewBadge>New</PreviewBadge>}
            when="2m ago"
          />
          <PreviewSeparator />
          <ActivityRow
            who="Jackson Lee"
            what="Updated Acme palette"
            badge={<PreviewBadge variant="secondary">Edit</PreviewBadge>}
            when="14m ago"
          />
          <PreviewSeparator />
          <ActivityRow
            who="Isabella Nguyen"
            what="Removed deprecated tokens"
            badge={<PreviewBadge variant="destructive">Removed</PreviewBadge>}
            when="1h ago"
          />
        </div>
      </PreviewCard>
    </div>
  );
}

function KpiTile({
  label,
  value,
  delta,
  negative,
}: {
  label: string;
  value: string;
  delta: string;
  negative?: boolean;
}) {
  return (
    <PreviewCard className="gap-1">
      <span
        className="text-xs font-medium uppercase tracking-wide"
        style={{ color: "var(--muted-foreground)" }}
      >
        {label}
      </span>
      <span className="text-2xl font-semibold">{value}</span>
      <span
        className="text-xs"
        style={{ color: negative ? "var(--destructive)" : "var(--primary)" }}
      >
        {delta}
      </span>
    </PreviewCard>
  );
}

function BarStack() {
  const data = [
    { day: "Mon", a: 42, b: 28, c: 18 },
    { day: "Tue", a: 38, b: 24, c: 22 },
    { day: "Wed", a: 56, b: 30, c: 12 },
    { day: "Thu", a: 48, b: 32, c: 24 },
    { day: "Fri", a: 62, b: 38, c: 28 },
    { day: "Sat", a: 36, b: 22, c: 14 },
    { day: "Sun", a: 30, b: 18, c: 10 },
  ];
  const max = 100;
  return (
    <div className="flex h-44 gap-3">
      {data.map((d) => {
        const total = d.a + d.b + d.c;
        const heightPct = (total / max) * 100;
        return (
          <div key={d.day} className="flex flex-1 flex-col">
            <div className="flex flex-1 flex-col justify-end">
              <div
                className="flex w-full flex-col-reverse overflow-hidden rounded-[calc(var(--radius)*0.6)]"
                style={{ height: `${heightPct}%` }}
              >
                <div
                  style={{ height: `${(d.a / total) * 100}%`, backgroundColor: "var(--chart-1)" }}
                />
                <div
                  style={{ height: `${(d.b / total) * 100}%`, backgroundColor: "var(--chart-2)" }}
                />
                <div
                  style={{ height: `${(d.c / total) * 100}%`, backgroundColor: "var(--chart-3)" }}
                />
              </div>
            </div>
            <span
              className="mt-2 text-center text-[10px]"
              style={{ color: "var(--muted-foreground)" }}
            >
              {d.day}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function ActivityRow({
  who,
  what,
  badge,
  when,
}: {
  who: string;
  what: string;
  badge: ReactNode;
  when: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-5 py-3">
      <div className="flex items-center gap-3">
        <div
          className="flex size-8 items-center justify-center rounded-full text-xs font-semibold"
          style={{ backgroundColor: "var(--accent)", color: "var(--accent-foreground)" }}
        >
          {who
            .split(" ")
            .map((part) => part[0])
            .join("")}
        </div>
        <div className="flex flex-col">
          <span className="text-sm font-medium">{who}</span>
          <span className="text-xs" style={{ color: "var(--muted-foreground)" }}>
            {what}
          </span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {badge}
        <span className="text-xs tabular-nums" style={{ color: "var(--muted-foreground)" }}>
          {when}
        </span>
      </div>
    </div>
  );
}
