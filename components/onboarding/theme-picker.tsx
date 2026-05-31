"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Dices, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { fieldControlClass } from "@/components/onboarding/fields";
import { autoFixToAA } from "@/lib/theme/a11y";
import { PRESETS, presetSwatches } from "@/lib/theme/presets";
import { randomizeTheme } from "@/lib/theme/randomize";
import type { ThemePayload } from "@/lib/theme/schema";
import { cn } from "@/lib/utils";

const VIBES = [
  "warm editorial, cream + clay",
  "calm clinical SaaS",
  "neon terminal, dark",
  "playful pastel startup",
];

/**
 * The onboarding theme experience — a compact slice of the Theme Studio:
 *   - Surprise me  → randomizeTheme() (a preset, or a hue-remixed + AA-fixed one)
 *   - Generate     → POST /api/theme/generate from a free-text vibe (graceful
 *                    503 when no OpenRouter key is set yet)
 *   - Presets      → the full PRESETS grid with swatches
 *
 * Each action hands a complete ThemePayload up via setThemePayload, so the live
 * preview pane re-themes instantly and Save persists it. Full per-token control
 * lives in the real Theme Studio after setup.
 */
export function OnboardingThemePicker({
  themePayload,
  setThemePayload,
}: {
  themePayload: ThemePayload | null;
  setThemePayload: (payload: ThemePayload) => void;
}) {
  const [vibe, setVibe] = React.useState("");
  const [generating, setGenerating] = React.useState(false);
  const [needsKey, setNeedsKey] = React.useState(false);

  // Math.random lives in the click handler (never render) → no purity issue.
  const surprise = React.useCallback(() => {
    const { payload, label } = randomizeTheme(themePayload ?? PRESETS[0].payload);
    setThemePayload(payload);
    toast.success(`Surprise — ${label}`);
  }, [themePayload, setThemePayload]);

  const generate = React.useCallback(async () => {
    const trimmed = vibe.trim();
    if (!trimmed || generating) return;
    setGenerating(true);
    setNeedsKey(false);
    try {
      const res = await fetch("/api/theme/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vibe: trimmed }),
      });
      if (res.status === 503) {
        setNeedsKey(true); // no OpenRouter key yet — degrade quietly
        return;
      }
      if (!res.ok) {
        toast.error("Couldn't generate — try a different vibe.");
        return;
      }
      const data = (await res.json()) as { payload?: ThemePayload };
      if (data?.payload) {
        setThemePayload(autoFixToAA(data.payload).payload);
        toast.success("Theme generated", { description: "Auto-fixed to AA." });
      }
    } catch {
      toast.error("Network error — couldn't generate.");
    } finally {
      setGenerating(false);
    }
  }, [vibe, generating, setThemePayload]);

  return (
    <div className="space-y-4">
      {/* Surprise me + Generate from a vibe */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <Button type="button" variant="outline" onClick={surprise} className="shrink-0">
          <Dices className="size-4" aria-hidden />
          Surprise me
        </Button>
        <div className="flex flex-1 items-center gap-2">
          <input
            value={vibe}
            onChange={(e) => setVibe(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void generate();
              }
            }}
            placeholder="Describe a vibe…"
            aria-label="Describe a theme vibe to generate"
            className={cn(fieldControlClass, "h-10 px-3.5")}
          />
          <Button
            type="button"
            onClick={() => void generate()}
            disabled={generating || !vibe.trim()}
            className="shrink-0"
          >
            {generating ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <Sparkles className="size-4" aria-hidden />
            )}
            Generate
          </Button>
        </div>
      </div>

      {/* Vibe suggestion chips */}
      <div className="flex flex-wrap gap-1.5">
        {VIBES.map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setVibe(v)}
            className="rounded-full border border-border/70 px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            {v}
          </button>
        ))}
      </div>

      {needsKey ? (
        <p className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
          AI generation needs an OpenRouter key — add one on the{" "}
          <strong className="font-medium text-foreground">Corpus</strong> step, or just roll the
          dice / pick a preset below.
        </p>
      ) : null}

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
