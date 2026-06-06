"use client";

import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

/**
 * Pure-SVG budget ring — the primary "messages today / cap" visual on /usage.
 * Adapted from darrenhead's usage hero: a single conic progress arc whose tint
 * carries meaning at a glance (emerald → amber → rose as the cap fills). The
 * center shows used / cap; a sub-label sits beneath.
 *
 * Three-state tone matches darrenhead's `progressTone`: rose at ≥90%,
 * amber from 70–90%, emerald otherwise.
 */

/** Stroke color by pressure — mirrors darrenhead's progress tints. */
function ringTone(pct: number): string {
  if (pct >= 90) return "stroke-rose-500";
  if (pct >= 70) return "stroke-amber-500";
  return "stroke-emerald-500";
}

export function BudgetRing({
  used,
  cap,
  label,
  sublabel,
}: {
  used: number;
  cap: number;
  label: string;
  sublabel?: string;
}) {
  const t = useTranslations("usage");
  const hasCap = cap > 0;
  const displayUsed = hasCap ? Math.min(used, cap) : used;
  const pct = hasCap ? Math.min(100, (displayUsed / cap) * 100) : 0;
  const remaining = hasCap ? Math.max(0, cap - used) : 0;

  // Geometry: a 120-unit viewbox circle, 10-unit stroke.
  const size = 120;
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dashOffset = c - (pct / 100) * c;

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-6">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg
          viewBox={`0 0 ${size} ${size}`}
          className="size-full -rotate-90"
          role="img"
          aria-label={t("ring.ariaLabel", {
            label,
            used: displayUsed,
            cap,
          })}
        >
          {/* Track */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            strokeWidth={stroke}
            className="stroke-muted"
          />
          {/* Progress arc */}
          {hasCap ? (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={c}
              strokeDashoffset={dashOffset}
              className={cn(
                "transition-[stroke-dashoffset] duration-700 ease-out",
                ringTone(pct),
              )}
            />
          ) : null}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-foreground text-2xl font-semibold tabular-nums">
            {displayUsed}
          </span>
          {hasCap ? (
            <span className="text-muted-foreground text-xs tabular-nums">
              {t("ring.ofCap", { cap })}
            </span>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col items-center gap-1 text-center sm:items-start sm:text-start">
        <span className="text-foreground text-sm font-medium">{label}</span>
        {hasCap ? (
          <span className="text-muted-foreground text-sm">
            {t.rich("ring.messagesLeft", {
              count: remaining,
              value: (chunks) => (
                <span className="text-foreground font-medium tabular-nums">
                  {chunks}
                </span>
              ),
            })}
          </span>
        ) : (
          <span className="text-muted-foreground text-sm">
            {t("ring.noCap")}
          </span>
        )}
        {sublabel ? (
          <span className="text-muted-foreground/80 text-xs">{sublabel}</span>
        ) : null}
      </div>
    </div>
  );
}
