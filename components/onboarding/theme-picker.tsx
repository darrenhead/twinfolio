"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Dices } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";

import { PRESETS, presetSwatches } from "@/lib/theme/presets";
import { randomizeTheme } from "@/lib/theme/randomize";
import type { ThemePayload } from "@/lib/theme/schema";
import { cn } from "@/lib/utils";

/** Vivid swatch row for the "Surprise me" card — hints at randomness. */
const SURPRISE_SWATCHES = [
  "oklch(0.7 0.18 25)",
  "oklch(0.72 0.16 140)",
  "oklch(0.68 0.17 255)",
  "oklch(0.78 0.15 90)",
];

const cardBase =
  "group relative flex flex-col gap-2.5 rounded-xl border p-3 text-start transition-colors";

/**
 * The onboarding theme experience — a compact slice of the Theme Studio. A grid
 * of starter palettes plus a "Surprise me" card (same shape) that rolls a random
 * remix (palette + corners + shadow + font). Each choice hands a full
 * ThemePayload up; the wizard applies it to the whole /welcome surface live.
 * Per-token control lives in the real Theme Studio after setup.
 */
export function OnboardingThemePicker({
  themePayload,
  setThemePayload,
}: {
  themePayload: ThemePayload | null;
  setThemePayload: (payload: ThemePayload) => void;
}) {
  const t = useTranslations("onboarding");
  // Math.random lives in the click handler (never render) → no purity issue.
  const surprise = React.useCallback(() => {
    const { payload, label } = randomizeTheme(themePayload ?? PRESETS[0].payload);
    setThemePayload(payload);
    toast.success(t("themePicker.surpriseToast", { label }));
  }, [themePayload, setThemePayload, t]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {/* Surprise me — same card shape as a preset. */}
        <button
          type="button"
          onClick={surprise}
          className={cn(
            cardBase,
            "border-border/60 hover:border-primary/50 hover:bg-card border-dashed",
          )}
        >
          <span className="flex items-center justify-between">
            <span className="text-xs font-medium">{t("themePicker.surpriseMe")}</span>
            <Dices className="text-muted-foreground size-3.5" aria-hidden />
          </span>
          <span className="flex gap-1" aria-hidden>
            {SURPRISE_SWATCHES.map((color, i) => (
              <span
                key={i}
                className="h-6 flex-1 rounded-md border border-border/50"
                style={{ backgroundColor: color }}
              />
            ))}
          </span>
        </button>

        {PRESETS.map((preset) => {
          const swatches = presetSwatches(preset);
          const selected = themePayload === preset.payload;
          return (
            <button
              key={preset.name}
              type="button"
              onClick={() => setThemePayload(preset.payload)}
              aria-pressed={selected}
              className={cn(
                cardBase,
                selected
                  ? "border-primary ring-2 ring-primary/30"
                  : "border-border/60 hover:border-primary/50 hover:bg-card",
              )}
            >
              <span className="flex items-center justify-between">
                <span className="text-xs font-medium">{preset.name}</span>
                {selected ? (
                  <span className="flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <Check className="size-2.5" aria-hidden />
                  </span>
                ) : null}
              </span>
              <span className="flex gap-1" aria-hidden>
                {swatches.map((color, i) => (
                  <span
                    key={i}
                    className="h-6 flex-1 rounded-md border border-border/50"
                    style={{ backgroundColor: color }}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>

      <p className="text-xs text-muted-foreground">
        {t.rich("themePicker.fullControl", {
          studioLink: (chunks) => (
            <Link
              href="/admin/appearance/theme"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              {chunks}
            </Link>
          ),
        })}
      </p>
    </div>
  );
}
