"use client";

import { useTranslations } from "next-intl";

import { Slider } from "@/components/ui/slider";
import {
  FontCombobox,
  MONO_FONTS,
  SANS_FONTS,
  SERIF_FONTS,
  type FontPreset,
} from "@/components/theme-studio/panels/font-combobox";
import { useThemeStudio, type MetaKey } from "@/components/theme-studio/theme-context";
import { cn } from "@/lib/utils";

/**
 * Typography editor — one combobox per font slot (sans/serif/mono) plus a
 * letter-spacing control (chip row + slider). All edits flow through
 * `set-meta`.
 */

const TRACKING_PRESETS: ReadonlyArray<{ labelKey: string; value: string }> = [
  { labelKey: "trackingTighter", value: "-0.05em" },
  { labelKey: "trackingTight", value: "-0.025em" },
  { labelKey: "trackingNormal", value: "0em" },
  { labelKey: "trackingWide", value: "0.025em" },
  { labelKey: "trackingWider", value: "0.05em" },
  { labelKey: "trackingWidest", value: "0.1em" },
];

export function TypographyPanel() {
  const t = useTranslations("themeStudio");
  const { payload, setMeta } = useThemeStudio();
  const letterSpacing = payload.theme["letter-spacing"] ?? "0em";
  const lsEm = parseFloat(letterSpacing);

  const pickFont = (key: Extract<MetaKey, `font-${string}`>, preset: FontPreset) => {
    setMeta(key, preset.stack);
  };

  return (
    <div className="flex flex-col gap-7 p-4">
      <section className="flex flex-col gap-3">
        <h3 className="text-[11px] font-semibold uppercase tracking-wide text-foreground/80">
          {t("fontFamily")}
        </h3>

        <FontField label={t("fontSans")}>
          <FontCombobox
            fonts={SANS_FONTS}
            currentStack={payload.theme["font-sans"]}
            onPick={(preset) => pickFont("font-sans", preset)}
            placeholder={t("fontSansPlaceholder")}
          />
        </FontField>

        <FontField label={t("fontSerif")}>
          <FontCombobox
            fonts={SERIF_FONTS}
            currentStack={payload.theme["font-serif"]}
            onPick={(preset) => pickFont("font-serif", preset)}
            placeholder={t("fontSerifPlaceholder")}
          />
        </FontField>

        <FontField label={t("fontMono")}>
          <FontCombobox
            fonts={MONO_FONTS}
            currentStack={payload.theme["font-mono"]}
            onPick={(preset) => pickFont("font-mono", preset)}
            placeholder={t("fontMonoPlaceholder")}
          />
        </FontField>

        <p className="text-[11px] text-muted-foreground">
          {t("fontFallbackNote")}
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-foreground/80">
            {t("letterSpacing")}
          </h3>
          <span className="font-mono text-xs tabular-nums text-muted-foreground">
            {letterSpacing}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {TRACKING_PRESETS.map((preset) => {
            const active = preset.value === letterSpacing;
            return (
              <button
                key={preset.value}
                type="button"
                onClick={() => setMeta("letter-spacing", preset.value)}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "border border-border text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {t(preset.labelKey)}
              </button>
            );
          })}
        </div>

        <Slider
          min={-0.05}
          max={0.1}
          step={0.005}
          value={Number.isFinite(lsEm) ? lsEm : 0}
          onValueChange={(next) => setMeta("letter-spacing", `${next.toFixed(3)}em`)}
        />

        <p className="text-[11px] text-muted-foreground">
          {t("letterSpacingNotePrefix")}{" "}
          <code className="font-mono">tracking-*</code> {t("letterSpacingNoteSuffix")}
        </p>
      </section>
    </div>
  );
}

function FontField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </label>
      {children}
    </div>
  );
}
