"use client";

import { useTranslations } from "next-intl";

import { Slider } from "@/components/ui/slider";
import { useThemeStudio } from "@/components/theme-studio/theme-context";
import { SHADOW_PRESETS, normalizeShadowPreset, type ShadowPreset } from "@/lib/theme/schema";
import { cn } from "@/lib/utils";

/**
 * Misc theme tokens: border radius + shadow intensity. (Spacing and
 * icon-library from the darrenhead studio are dropped — Twinfolio's theme
 * schema doesn't carry them.) Each section pairs preset chips with a slider
 * for fine control.
 */

const RADIUS_PRESETS: ReadonlyArray<{ labelKey: string; value: string }> = [
  { labelKey: "radiusNone", value: "0rem" },
  { labelKey: "radiusSm", value: "0.3rem" },
  { labelKey: "radiusMd", value: "0.5rem" },
  { labelKey: "radiusLg", value: "0.75rem" },
  { labelKey: "radiusXl", value: "1rem" },
  { labelKey: "radius2xl", value: "1.5rem" },
];

const SHADOW_DESCRIPTION_KEYS: Record<ShadowPreset, string> = {
  none: "shadowNone",
  soft: "shadowSoft",
  default: "shadowDefault",
  bold: "shadowBold",
  brutal: "shadowBrutal",
};

export function OtherPanel() {
  const t = useTranslations("themeStudio");
  const { payload, setMeta } = useThemeStudio();
  const radiusRem = parseFloat(payload.theme.radius);
  // Normalize: a generated payload can carry an out-of-enum shadow, and
  // SHADOW_DESCRIPTION_KEYS[shadow] is indexed unguarded below.
  const shadow: ShadowPreset = normalizeShadowPreset(payload.theme.shadow);

  return (
    <div className="flex flex-col gap-7 p-4">
      <ControlSection label={t("borderRadius")} valueDisplay={payload.theme.radius}>
        <PresetChips
          presets={RADIUS_PRESETS.map((p) => ({ label: t(p.labelKey), value: p.value }))}
          value={payload.theme.radius}
          onChange={(value) => setMeta("radius", value)}
        />
        <Slider
          min={0}
          max={2}
          step={0.025}
          value={Number.isFinite(radiusRem) ? radiusRem : 0.625}
          onValueChange={(next) => setMeta("radius", `${next.toFixed(3)}rem`)}
        />
        <p className="text-[11px] text-muted-foreground">
          {t("radiusNote")}
        </p>
      </ControlSection>

      <ControlSection label={t("shadow")} valueDisplay={shadow}>
        <ShadowChips value={shadow} onChange={(value) => setMeta("shadow", value)} />
        <p className="text-[11px] text-muted-foreground">{t(SHADOW_DESCRIPTION_KEYS[shadow])}</p>
      </ControlSection>
    </div>
  );
}

function ControlSection({
  label,
  valueDisplay,
  children,
}: {
  label: string;
  valueDisplay: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 className="text-[11px] font-semibold uppercase tracking-wide text-foreground/80">
          {label}
        </h3>
        <span className="font-mono text-xs tabular-nums text-muted-foreground">
          {valueDisplay}
        </span>
      </div>
      {children}
    </section>
  );
}

function PresetChips({
  presets,
  value,
  onChange,
}: {
  presets: ReadonlyArray<{ label: string; value: string }>;
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {presets.map((preset) => {
        const active = preset.value === value;
        return (
          <button
            key={preset.value}
            type="button"
            onClick={() => onChange(preset.value)}
            className={cn(
              "rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
              active
                ? "bg-primary text-primary-foreground"
                : "border border-border text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {preset.label}
          </button>
        );
      })}
    </div>
  );
}

function ShadowChips({
  value,
  onChange,
}: {
  value: ShadowPreset;
  onChange: (next: ShadowPreset) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {SHADOW_PRESETS.map((preset) => {
        const active = preset === value;
        return (
          <button
            key={preset}
            type="button"
            onClick={() => onChange(preset)}
            className={cn(
              "rounded-full px-2.5 py-1 text-[11px] font-medium capitalize transition-colors",
              active
                ? "bg-primary text-primary-foreground"
                : "border border-border text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {preset}
          </button>
        );
      })}
    </div>
  );
}
