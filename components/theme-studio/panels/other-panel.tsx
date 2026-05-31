"use client";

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

const RADIUS_PRESETS: ReadonlyArray<{ label: string; value: string }> = [
  { label: "None", value: "0rem" },
  { label: "Sm", value: "0.3rem" },
  { label: "Md", value: "0.5rem" },
  { label: "Lg", value: "0.75rem" },
  { label: "Xl", value: "1rem" },
  { label: "2xl", value: "1.5rem" },
];

const SHADOW_DESCRIPTIONS: Record<ShadowPreset, string> = {
  none: "Flat — no shadows anywhere.",
  soft: "Subtle ambient depth, low contrast.",
  default: "shadcn defaults — gentle elevation.",
  bold: "Stronger lift, ~2× default opacity.",
  brutal: "Hard offsets, no blur — for brutalism / neobrutalism.",
};

export function OtherPanel() {
  const { payload, setMeta } = useThemeStudio();
  const radiusRem = parseFloat(payload.theme.radius);
  // Normalize: a generated payload can carry an out-of-enum shadow, and
  // SHADOW_DESCRIPTIONS[shadow] is indexed unguarded below.
  const shadow: ShadowPreset = normalizeShadowPreset(payload.theme.shadow);

  return (
    <div className="flex flex-col gap-7 p-4">
      <ControlSection label="Border radius" valueDisplay={payload.theme.radius}>
        <PresetChips
          presets={RADIUS_PRESETS}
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
          Single source — sm/md/lg/xl derive on export.
        </p>
      </ControlSection>

      <ControlSection label="Shadow" valueDisplay={shadow}>
        <ShadowChips value={shadow} onChange={(value) => setMeta("shadow", value)} />
        <p className="text-[11px] text-muted-foreground">{SHADOW_DESCRIPTIONS[shadow]}</p>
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
