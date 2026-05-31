"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Dices } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { PRESETS, presetSwatches } from "@/lib/theme/presets";
import { randomizeTheme } from "@/lib/theme/randomize";
import type { ThemePayload } from "@/lib/theme/schema";
import { cn } from "@/lib/utils";

/**
 * The onboarding theme experience — a compact slice of the Theme Studio:
 *   - Surprise me → randomizeTheme() (a preset, or a hue-remixed + AA-fixed one)
 *   - Presets     → the PRESETS grid with swatches
 *
 * Each choice hands a complete ThemePayload up via setThemePayload; the wizard
 * applies it to the whole /welcome surface live. Full per-token control (and AI
 * vibe-generation) lives in the real Theme Studio after setup.
 */
export function OnboardingThemePicker({
  themePayload,
  setThemePayload,
}: {
  themePayload: ThemePayload | null;
  setThemePayload: (payload: ThemePayload) => void;
}) {
  // Math.random lives in the click handler (never render) → no purity issue.
  const surprise = React.useCallback(() => {
    const { payload, label } = randomizeTheme(themePayload ?? PRESETS[0].payload);
    setThemePayload(payload);
    toast.success(`Surprise — ${label}`);
  }, [themePayload, setThemePayload]);

  return (
    <div className="space-y-4">
      <Button type="button" variant="outline" onClick={surprise} className="w-fit">
        <Dices className="size-4" aria-hidden />
        Surprise me
      </Button>

      {/* Preset grid */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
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
                "group relative flex flex-col gap-2.5 rounded-xl border p-3 text-left transition-colors",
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
        Want full control of colors, fonts, radius, and shadows?{" "}
        <Link
          href="/admin/theme"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Open the Theme Studio
        </Link>{" "}
        after setup.
      </p>
    </div>
  );
}
