"use client";

import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

/**
 * A single selectable font stack. `label` is the human name shown in the
 * dropdown; `stack` is the full CSS `font-family` value written into the theme.
 */
export type FontPreset = { label: string; stack: string };

const SYSTEM_SANS = `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
const SYSTEM_SERIF = `ui-serif, Georgia, Cambria, "Times New Roman", serif`;
const SYSTEM_MONO = `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;

/**
 * Curated font catalogs. ~16 stacks across the three slots — a pragmatic mix
 * of system stacks and popular Google/web families (named first, system
 * fallbacks appended). The studio writes the whole `stack` string into the
 * theme; if a Google family isn't installed locally the stack falls through to
 * the system fallback, so the preview never renders blank.
 */
export const SANS_FONTS: ReadonlyArray<FontPreset> = [
  { label: "System sans", stack: SYSTEM_SANS },
  { label: "Inter", stack: `"Inter", ${SYSTEM_SANS}` },
  { label: "Geist", stack: `"Geist", ${SYSTEM_SANS}` },
  { label: "Roboto", stack: `"Roboto", ${SYSTEM_SANS}` },
  { label: "Open Sans", stack: `"Open Sans", ${SYSTEM_SANS}` },
  { label: "Manrope", stack: `"Manrope", ${SYSTEM_SANS}` },
  { label: "Poppins", stack: `"Poppins", ${SYSTEM_SANS}` },
  { label: "DM Sans", stack: `"DM Sans", ${SYSTEM_SANS}` },
];

export const SERIF_FONTS: ReadonlyArray<FontPreset> = [
  { label: "System serif", stack: SYSTEM_SERIF },
  { label: "Playfair Display", stack: `"Playfair Display", ${SYSTEM_SERIF}` },
  { label: "Lora", stack: `"Lora", ${SYSTEM_SERIF}` },
  { label: "Merriweather", stack: `"Merriweather", ${SYSTEM_SERIF}` },
  { label: "Source Serif 4", stack: `"Source Serif 4", ${SYSTEM_SERIF}` },
];

export const MONO_FONTS: ReadonlyArray<FontPreset> = [
  { label: "System mono", stack: SYSTEM_MONO },
  { label: "JetBrains Mono", stack: `"JetBrains Mono", ${SYSTEM_MONO}` },
  { label: "Geist Mono", stack: `"Geist Mono", ${SYSTEM_MONO}` },
  { label: "IBM Plex Mono", stack: `"IBM Plex Mono", ${SYSTEM_MONO}` },
  { label: "Fira Code", stack: `"Fira Code", ${SYSTEM_MONO}` },
];

/**
 * Font picker. A native `<select>` (no extra dependency, no Command/Popover
 * primitive) styled to match the studio chrome. When the current stack isn't
 * one of the curated presets a synthetic "Custom" option is shown so the value
 * round-trips without being silently dropped.
 */
export function FontCombobox({
  fonts,
  currentStack,
  onPick,
  placeholder,
}: {
  fonts: ReadonlyArray<FontPreset>;
  currentStack: string;
  onPick: (preset: FontPreset) => void;
  placeholder?: string;
}) {
  const t = useTranslations("themeStudio");
  const resolvedPlaceholder = placeholder ?? t("fontPickPlaceholder");
  const match = fonts.find((f) => f.stack === currentStack);
  const isCustom = !match && Boolean(currentStack);

  return (
    <div className="relative">
      <select
        value={match ? match.stack : isCustom ? "__custom__" : ""}
        onChange={(event) => {
          const next = fonts.find((f) => f.stack === event.target.value);
          if (next) onPick(next);
        }}
        aria-label={resolvedPlaceholder}
        className={cn(
          "h-9 w-full appearance-none truncate rounded-md border border-input bg-background ps-3 pe-8 text-sm text-foreground transition-colors hover:bg-muted/50 focus:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30",
        )}
        style={{ fontFamily: currentStack || undefined }}
      >
        {!match && !isCustom ? (
          <option value="" disabled>
            {resolvedPlaceholder}
          </option>
        ) : null}
        {isCustom ? (
          <option value="__custom__" disabled>
            {t("fontCustomOption", {
              family: extractFirstFamily(currentStack) ?? t("fontCustomCurrent"),
            })}
          </option>
        ) : null}
        {fonts.map((preset) => (
          <option key={preset.label} value={preset.stack}>
            {preset.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}

function extractFirstFamily(stack: string | undefined): string | null {
  if (!stack) return null;
  const match = stack.match(/^\s*"?([^",(]+)"?/);
  if (!match) return null;
  const family = match[1].trim();
  if (!family) return null;
  // A CSS var() font has no human family name; let the caller fall back to its
  // translated "current" label rather than a hardcoded one.
  if (family.startsWith("var(")) return null;
  return family;
}
