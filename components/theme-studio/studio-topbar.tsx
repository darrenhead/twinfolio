"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Dices, Eye, Loader2, Palette } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ModeSwitch } from "@/components/theme-studio/mode-switch";
import { useThemeStudio } from "@/components/theme-studio/theme-context";
import { auditTheme, scoreSeverity } from "@/lib/theme/a11y";
import { generateGlobalsCss } from "@/lib/theme/css-generator";
import { PRESETS, presetSwatches } from "@/lib/theme/presets";
import { randomizeTheme } from "@/lib/theme/randomize";
import { cn } from "@/lib/utils";

/**
 * Studio topbar. Holds: brand label, presets dropdown (with swatch rows),
 * mode switch, A11y score chip (jumps to the A11y tab), Randomize, Copy CSS,
 * and the primary Apply & Save.
 *
 * Single-tenant port — DROPPED: account, save-to-cloud, sharing, command
 * palette, install/export-registry, fullscreen. Apply & Save POSTs the payload
 * to /api/theme which writes app/theme.css.
 */
export function StudioTopbar({ onJumpToA11y }: { onJumpToA11y?: () => void }) {
  const { payload, mode, setMode, dispatch } = useThemeStudio();
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  const a11yScore = useMemo(() => auditTheme(payload).overall, [payload]);

  const handleRandom = () => {
    const { payload: next, label } = randomizeTheme(payload);
    dispatch({ type: "set-payload", payload: next, presetName: label });
    toast.success(`Randomized · ${label}`);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generateGlobalsCss(payload));
      setCopied(true);
      toast.success("Copied globals.css to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Clipboard blocked — couldn't copy.");
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/theme", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        toast.success("Saved to app/theme.css — reload to see it across the site");
      } else {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(body.error ?? "Couldn't save the theme.");
      }
    } catch {
      toast.error("Network error — couldn't save.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-border bg-background px-3 py-3 sm:px-4">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <span className="inline-flex shrink-0 items-center gap-2 px-1.5 py-1">
          <Palette className="size-4 text-primary" />
          <span className="text-sm font-semibold tracking-tight text-foreground">
            Theme Studio
          </span>
        </span>
        <div className="hidden lg:flex">
          <PresetMenu />
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <ModeSwitch mode={mode} onChange={setMode} />

        <TopbarSeparator />

        <div className="hidden sm:inline-flex">
          <A11yBadge score={a11yScore} onClick={onJumpToA11y} />
        </div>

        <TopbarSeparator />

        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={handleRandom}
          aria-label="Randomize theme"
          title="Randomize"
        >
          <Dices className="size-4" />
        </Button>

        <Button type="button" variant="outline" size="default" onClick={handleCopy}>
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          <span className="hidden sm:inline">{copied ? "Copied" : "Copy CSS"}</span>
        </Button>

        <Button type="button" size="default" onClick={handleSave} disabled={saving}>
          {saving ? <Loader2 className="size-4 animate-spin" /> : null}
          <span className="hidden sm:inline">{saving ? "Saving…" : "Apply & Save"}</span>
          <span className="sm:hidden">{saving ? "…" : "Save"}</span>
        </Button>
      </div>
    </header>
  );
}

/** Presets dropdown — name + swatch row per the engine's presetSwatches. */
function PresetMenu() {
  const { presetName, applyPreset } = useThemeStudio();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="max-w-[200px]">
          <span className="truncate">{presetName}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuLabel className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          Presets
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {PRESETS.map((preset) => {
          const swatches = presetSwatches(preset);
          const active = preset.name === presetName;
          return (
            <DropdownMenuItem
              key={preset.name}
              onSelect={() => applyPreset(preset.name, preset.payload)}
            >
              <span className="flex items-center -space-x-1">
                {swatches.map((color, i) => (
                  <span
                    key={i}
                    className="size-3 rounded-full border border-border/40 bg-clip-padding shadow-sm"
                    style={{ backgroundColor: color, zIndex: swatches.length - i }}
                  />
                ))}
              </span>
              <span className="flex-1 text-sm font-medium">{preset.name}</span>
              {active ? <Check className="size-4 text-primary" /> : null}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Contrast-audit chip — tinted by severity; jumps to the A11y tab. */
function A11yBadge({ score, onClick }: { score: number; onClick?: () => void }) {
  const sev = scoreSeverity(score);
  const colorClass =
    sev === "good"
      ? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/15"
      : sev === "warn"
        ? "text-amber-600 dark:text-amber-400 bg-amber-500/10 hover:bg-amber-500/15"
        : "text-red-600 dark:text-red-400 bg-red-500/10 hover:bg-red-500/15";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      aria-label={`Accessibility score ${score} out of 100`}
      title={`WCAG AA score ${score}/100 (worst of light/dark)`}
      className={cn(
        "inline-flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors disabled:cursor-default",
        colorClass,
      )}
    >
      <Eye className="size-4" />
      <span className="tabular-nums">{score}</span>
    </button>
  );
}

function TopbarSeparator() {
  return <span aria-hidden className="mx-1 hidden h-5 w-px bg-border sm:inline-block" />;
}
