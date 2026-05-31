"use client";

import { useMemo } from "react";
import { AlertTriangle, Wand2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useThemeStudio } from "@/components/theme-studio/theme-context";
import {
  auditTheme,
  autoFixToAA,
  scoreSeverity,
  type ContrastPair,
  type ModeReport,
  type PairLevel,
} from "@/lib/theme/a11y";
import type { ThemeMode } from "@/lib/theme/schema";
import { cn } from "@/lib/utils";

/**
 * Accessibility audit panel. Renders the live `auditTheme(payload)` for both
 * modes: failing pairs callout, an "Auto-fix to AA" action, and a per-mode
 * breakdown with contrast ratios + pass/fail level pills.
 *
 * Twinfolio's engine exposes only the whole-payload `autoFixToAA` (no
 * per-pair fixer), so every Fix affordance runs the same fixer and reports how
 * many pairs it touched.
 */
export function A11yPanel() {
  const { payload, dispatch } = useThemeStudio();
  const report = useMemo(() => auditTheme(payload), [payload]);

  const failing = useMemo(() => {
    type Row = { mode: ThemeMode; pair: ContrastPair };
    const rows: Row[] = [];
    for (const pair of report.light.pairs) {
      if (!pair.passes && pair.kind !== "ui-advisory") rows.push({ mode: "light", pair });
    }
    for (const pair of report.dark.pairs) {
      if (!pair.passes && pair.kind !== "ui-advisory") rows.push({ mode: "dark", pair });
    }
    return rows;
  }, [report]);

  const handleAutoFix = () => {
    const { payload: fixed, changes } = autoFixToAA(payload);
    if (changes.length === 0) {
      toast.info("Already AA — nothing to fix.");
      return;
    }
    dispatch({ type: "set-payload", payload: fixed, presetName: "Custom (AA-fixed)" });
    toast.success(`Fixed ${changes.length} ${changes.length === 1 ? "pair" : "pairs"} to AA`, {
      description: "Hue + chroma preserved.",
    });
  };

  return (
    <div className="flex flex-col gap-4 p-4">
      <ScoreHeader
        overall={report.overall}
        failingCount={failing.length}
        onAutoFix={handleAutoFix}
      />

      {failing.length > 0 ? <IssuesCallout rows={failing} /> : null}

      <Tabs defaultValue="light" className="flex flex-col gap-3">
        <TabsList className="self-start bg-muted/60">
          <TabsTrigger value="light" className="gap-1.5">
            Light <ModeScorePill score={report.light.score} />
          </TabsTrigger>
          <TabsTrigger value="dark" className="gap-1.5">
            Dark <ModeScorePill score={report.dark.score} />
          </TabsTrigger>
        </TabsList>
        <TabsContent value="light" className="m-0 flex flex-col gap-3">
          <ModeSection report={report.light} />
        </TabsContent>
        <TabsContent value="dark" className="m-0 flex flex-col gap-3">
          <ModeSection report={report.dark} />
        </TabsContent>
      </Tabs>

      <FootNote />
    </div>
  );
}

// ─── Header ────────────────────────────────────────────────────────

function ScoreHeader({
  overall,
  failingCount,
  onAutoFix,
}: {
  overall: number;
  failingCount: number;
  onAutoFix: () => void;
}) {
  const sev = scoreSeverity(overall);
  const subtitle =
    failingCount === 0
      ? sev === "good"
        ? "All pairs hit AA."
        : "No hard failures."
      : `${failingCount} pair${failingCount === 1 ? "" : "s"} failing AA.`;

  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-baseline gap-2">
          <span
            className={cn(
              "font-mono text-xl font-semibold leading-none tabular-nums",
              sev === "good"
                ? "text-emerald-600 dark:text-emerald-400"
                : sev === "warn"
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-red-600 dark:text-red-400",
            )}
          >
            {overall}
          </span>
          <span className="text-xs text-muted-foreground">/100</span>
        </div>
        {failingCount > 0 ? (
          <Button type="button" size="sm" onClick={onAutoFix}>
            <Wand2 className="size-3.5" />
            Auto-fix to AA
          </Button>
        ) : null}
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground">{subtitle}</p>
    </div>
  );
}

// ─── Failing pairs (cross-mode callout) ────────────────────────────

function IssuesCallout({
  rows,
}: {
  rows: ReadonlyArray<{ mode: ThemeMode; pair: ContrastPair }>;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-foreground/80">
        <AlertTriangle className="size-3 text-red-500" />
        Failing pairs · {rows.length}
      </h3>
      <ul className="flex flex-col gap-1">
        {rows.map(({ mode, pair }) => (
          <IssueRow key={`${mode}-${pair.key}`} mode={mode} pair={pair} />
        ))}
      </ul>
    </section>
  );
}

function IssueRow({ mode, pair }: { mode: ThemeMode; pair: ContrastPair }) {
  return (
    <li
      className="flex items-center gap-2 rounded-md border border-red-500/25 bg-red-500/[0.03] px-2 py-1.5 transition-colors hover:bg-red-500/[0.06]"
      title={pair.hint}
    >
      <Swatch fg={pair.fgValue} bg={pair.bgValue} />
      <div className="flex min-w-0 flex-1 items-center gap-1.5">
        <span className="truncate text-xs font-medium text-foreground">{pair.label}</span>
        <ModePill mode={mode} />
      </div>
      <span className="font-mono text-[11px] font-semibold tabular-nums text-red-600 dark:text-red-400">
        {pair.ratio.toFixed(2)}
      </span>
    </li>
  );
}

// ─── Per-mode breakdown ───────────────────────────────────────────

function ModeSection({ report }: { report: ModeReport }) {
  const text = report.pairs.filter((p) => p.kind === "text");
  const ui = report.pairs.filter((p) => p.kind === "ui");
  const advisory = report.pairs.filter((p) => p.kind === "ui-advisory");
  const sortPairs = (xs: ContrastPair[]) =>
    [...xs].sort((a, b) => Number(a.passes) - Number(b.passes));

  return (
    <div className="flex flex-col gap-4">
      <Group label="Text" requirement="4.5:1" pairs={sortPairs(text)} />
      <Group label="UI elements" requirement="3:1" pairs={sortPairs(ui)} />
      {advisory.length > 0 ? (
        <Group label="Decorative" requirement="advisory" pairs={sortPairs(advisory)} />
      ) : null}
    </div>
  );
}

function Group({
  label,
  requirement,
  pairs,
}: {
  label: string;
  requirement: string;
  pairs: ReadonlyArray<ContrastPair>;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2 text-[10px] uppercase tracking-wide text-muted-foreground">
        <span>{label}</span>
        <span className="font-mono normal-case tracking-normal">{requirement}</span>
      </div>
      <ul className="flex flex-col gap-1">
        {pairs.map((pair) => (
          <PairRow key={pair.key} pair={pair} />
        ))}
      </ul>
    </div>
  );
}

function PairRow({ pair }: { pair: ContrastPair }) {
  const isAdvisoryBelow = pair.kind === "ui-advisory" && pair.level === "Advisory";
  const isHardFail = !pair.passes && pair.kind !== "ui-advisory";

  return (
    <li
      className={cn(
        "group flex items-center gap-2 rounded-md border px-2 py-1.5 transition-colors",
        isHardFail
          ? "border-red-500/25 bg-red-500/[0.03] hover:bg-red-500/[0.06]"
          : isAdvisoryBelow
            ? "border-amber-500/20 bg-amber-500/[0.03] hover:bg-amber-500/[0.06]"
            : "border-border/60 bg-card hover:bg-muted/40",
      )}
      title={pair.hint}
    >
      <Swatch fg={pair.fgValue} bg={pair.bgValue} />
      <div className="flex min-w-0 flex-1 flex-col leading-tight">
        <span className="truncate text-xs font-medium text-foreground">{pair.label}</span>
        <span className="truncate text-[10px] text-muted-foreground">
          {pair.fgToken} on {pair.bgToken}
        </span>
      </div>
      <span
        className={cn(
          "font-mono text-[11px] font-semibold tabular-nums",
          isHardFail
            ? "text-red-600 dark:text-red-400"
            : isAdvisoryBelow
              ? "text-amber-600 dark:text-amber-400"
              : "text-foreground",
        )}
      >
        {pair.ratio.toFixed(2)}
      </span>
      <LevelPill level={pair.level} threshold={pair.threshold} />
    </li>
  );
}

// ─── Atoms ─────────────────────────────────────────────────────────

function Swatch({ fg, bg }: { fg: string; bg: string }) {
  return (
    <span
      className="inline-flex size-6 shrink-0 items-center justify-center rounded border border-border/40 bg-clip-padding shadow-sm"
      style={{ backgroundColor: bg, color: fg }}
      aria-hidden
    >
      <span className="text-[9px] font-semibold leading-none">Aa</span>
    </span>
  );
}

function ModePill({ mode }: { mode: ThemeMode }) {
  return (
    <span
      className={cn(
        "inline-flex h-4 shrink-0 items-center rounded px-1 text-[9px] font-semibold uppercase tracking-wide",
        mode === "light"
          ? "bg-amber-500/15 text-amber-700 dark:text-amber-400"
          : "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
      )}
    >
      {mode === "light" ? "L" : "D"}
    </span>
  );
}

function ModeScorePill({ score }: { score: number }) {
  const sev = scoreSeverity(score);
  return (
    <span
      className={cn(
        "inline-flex h-4 items-center rounded px-1.5 text-[9px] font-semibold tabular-nums",
        sev === "good"
          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
          : sev === "warn"
            ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
            : "bg-red-500/15 text-red-600 dark:text-red-400",
      )}
    >
      {score}
    </span>
  );
}

function LevelPill({ level, threshold }: { level: PairLevel; threshold: number }) {
  const map: Record<PairLevel, { label: string; className: string }> = {
    AAA: {
      label: "AAA",
      className: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    },
    AA: {
      label: "AA",
      className: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    },
    "AA-Large": {
      label: "Large",
      className: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
    },
    Advisory: {
      label: "Subtle",
      className: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    },
    Fail: {
      label: `<${threshold}`,
      className: "bg-red-500/15 text-red-600 dark:text-red-400",
    },
  };
  const meta = map[level];
  return (
    <span
      className={cn(
        "inline-flex h-4 shrink-0 items-center gap-0.5 rounded px-1 text-[9px] font-semibold tabular-nums",
        meta.className,
      )}
    >
      {meta.label}
    </span>
  );
}

function FootNote() {
  return (
    <p className="rounded-md border border-dashed border-border/60 p-3 text-[10px] leading-relaxed text-muted-foreground">
      WCAG 2.1 · text 4.5:1 (AA) / 7:1 (AAA), UI elements 3:1 (1.4.11). Decorative
      borders are advisory — they don&apos;t count against the score. Translucent
      values are composited over their background.
    </p>
  );
}
