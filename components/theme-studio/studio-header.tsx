"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Dices, Eye, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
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
 * Studio controls split to live INSIDE the admin header on /admin/appearance —
 * one toolbar, not two. Left cluster sits next to the "Appearance" breadcrumb;
 * right cluster sits before the owner menu. Both read the ThemeStudioProvider
 * that AdminShell lifts to wrap the header + body for this route, so they share
 * one state with the studio panes below.
 */

/** LEFT — preset menu, right after the "Appearance" breadcrumb. */
export function StudioHeaderControls() {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="text-border hidden sm:inline" aria-hidden>
        |
      </span>
      <PresetMenu />
    </div>
  );
}

/** RIGHT — mode / a11y / randomize / copy / save (before the owner menu). */
export function StudioHeaderActions() {
  const t = useTranslations("themeStudio");
  const { payload, mode, setMode, dispatch, publishes } = useThemeStudio();
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  const a11yScore = useMemo(() => auditTheme(payload).overall, [payload]);

  const handleRandom = () => {
    const { payload: next, label } = randomizeTheme(payload);
    dispatch({ type: "set-payload", payload: next, presetName: label });
    toast.success(t("toastRandomized", { label }));
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generateGlobalsCss(payload));
      setCopied(true);
      toast.success(t("toastCopied"));
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t("toastClipboardBlocked"));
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
        toast.success(t(publishes ? "toastPublished" : "toastSaved"));
      } else {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(body.error ?? t("toastSaveFailed"));
      }
    } catch {
      toast.error(t("toastSaveNetworkError"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex items-center gap-1 sm:gap-1.5">
      <ModeSwitch mode={mode} onChange={setMode} />
      <Separator />
      <A11yBadge score={a11yScore} />
      <Separator />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={handleRandom}
        aria-label={t("randomizeAriaLabel")}
        title={t("randomizeTitle")}
      >
        <Dices className="size-4" />
      </Button>
      <Button type="button" variant="outline" size="default" onClick={handleCopy}>
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
        <span className="hidden lg:inline">{copied ? t("copied") : t("copyCss")}</span>
      </Button>
      <Button type="button" size="default" onClick={handleSave} disabled={saving}>
        {saving ? <Loader2 className="size-4 animate-spin" /> : null}
        <span className="hidden sm:inline">
          {saving ? t("saving") : t(publishes ? "applyAndPublish" : "applyAndSave")}
        </span>
        <span className="sm:hidden">{saving ? "…" : t(publishes ? "publish" : "save")}</span>
      </Button>
    </div>
  );
}

/** Presets dropdown — name + swatch row per the engine's presetSwatches. */
function PresetMenu() {
  const t = useTranslations("themeStudio");
  const { presetName, applyPreset } = useThemeStudio();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="max-w-[160px]">
          <span className="truncate">{presetName}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuLabel className="text-muted-foreground text-[11px] font-medium tracking-wide uppercase">
          {t("presets")}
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
                    className="border-border/40 size-3 rounded-full border bg-clip-padding shadow-sm"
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

/** Contrast-audit chip — tinted by severity (read-only; details live in the A11y tab). */
function A11yBadge({ score }: { score: number }) {
  const t = useTranslations("themeStudio");
  const sev = scoreSeverity(score);
  const colorClass =
    sev === "good"
      ? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10"
      : sev === "warn"
        ? "text-amber-600 dark:text-amber-400 bg-amber-500/10"
        : "text-red-600 dark:text-red-400 bg-red-500/10";
  return (
    <span
      aria-label={t("a11yBadgeAriaLabel", { score })}
      title={t("a11yBadgeTitle", { score })}
      className={cn(
        "inline-flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-full px-2.5 text-xs font-semibold",
        colorClass,
      )}
    >
      <Eye className="size-4" />
      <span className="tabular-nums">{score}</span>
    </span>
  );
}

function Separator() {
  return <span aria-hidden className="bg-border mx-0.5 hidden h-5 w-px sm:inline-block" />;
}
