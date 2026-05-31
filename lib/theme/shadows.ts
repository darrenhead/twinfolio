import type { ShadowPreset } from "./schema";

/**
 * Tailwind v4 reads box-shadow utilities from a fixed set of CSS vars
 * (`--shadow-sm`, `--shadow`, `--shadow-md`, `--shadow-lg`, `--shadow-xl`,
 * `--shadow-2xl`). Overriding these at the wrapper level changes every
 * `shadow-*` utility in the preview surface in one go.
 *
 * Five named presets, each defining all six steps. Stored as plain CSS
 * box-shadow strings so they go straight into `element.style`.
 */
export type ShadowSet = {
  "shadow-sm": string;
  shadow: string;
  "shadow-md": string;
  "shadow-lg": string;
  "shadow-xl": string;
  "shadow-2xl": string;
};

const NONE: ShadowSet = {
  "shadow-sm": "0 0 #0000",
  shadow: "0 0 #0000",
  "shadow-md": "0 0 #0000",
  "shadow-lg": "0 0 #0000",
  "shadow-xl": "0 0 #0000",
  "shadow-2xl": "0 0 #0000",
};

const SOFT: ShadowSet = {
  "shadow-sm": "0 1px 1px 0 rgb(0 0 0 / 0.03)",
  shadow: "0 1px 2px 0 rgb(0 0 0 / 0.04), 0 1px 1px 0 rgb(0 0 0 / 0.03)",
  "shadow-md": "0 2px 4px -1px rgb(0 0 0 / 0.05), 0 1px 2px 0 rgb(0 0 0 / 0.03)",
  "shadow-lg": "0 6px 10px -2px rgb(0 0 0 / 0.06), 0 2px 4px -2px rgb(0 0 0 / 0.04)",
  "shadow-xl": "0 12px 20px -5px rgb(0 0 0 / 0.07), 0 4px 6px -2px rgb(0 0 0 / 0.05)",
  "shadow-2xl": "0 20px 35px -10px rgb(0 0 0 / 0.1)",
};

// shadcn / Tailwind v4 canonical default shadow scale.
const DEFAULT: ShadowSet = {
  "shadow-sm": "0 1px 2px 0 rgb(0 0 0 / 0.05)",
  shadow: "0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)",
  "shadow-md": "0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)",
  "shadow-lg": "0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)",
  "shadow-xl": "0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)",
  "shadow-2xl": "0 25px 50px -12px rgb(0 0 0 / 0.25)",
};

const BOLD: ShadowSet = {
  "shadow-sm": "0 2px 4px -1px rgb(0 0 0 / 0.1)",
  shadow: "0 4px 6px -1px rgb(0 0 0 / 0.15), 0 2px 4px -2px rgb(0 0 0 / 0.1)",
  "shadow-md": "0 8px 14px -3px rgb(0 0 0 / 0.18), 0 4px 6px -4px rgb(0 0 0 / 0.12)",
  "shadow-lg": "0 16px 24px -6px rgb(0 0 0 / 0.22), 0 8px 12px -6px rgb(0 0 0 / 0.15)",
  "shadow-xl": "0 30px 40px -10px rgb(0 0 0 / 0.28), 0 12px 16px -8px rgb(0 0 0 / 0.18)",
  "shadow-2xl": "0 40px 70px -20px rgb(0 0 0 / 0.4)",
};

/**
 * Brutalist look: hard offsets, no blur. Pairs naturally with zero-radius
 * themes and mono typography. Color stays solid black so it reads as an
 * explicit graphic element rather than ambient depth.
 */
const BRUTAL: ShadowSet = {
  "shadow-sm": "2px 2px 0 0 rgb(0 0 0 / 1)",
  shadow: "3px 3px 0 0 rgb(0 0 0 / 1)",
  "shadow-md": "4px 4px 0 0 rgb(0 0 0 / 1)",
  "shadow-lg": "6px 6px 0 0 rgb(0 0 0 / 1)",
  "shadow-xl": "8px 8px 0 0 rgb(0 0 0 / 1)",
  "shadow-2xl": "12px 12px 0 0 rgb(0 0 0 / 1)",
};

export const SHADOW_SETS: Record<ShadowPreset, ShadowSet> = {
  none: NONE,
  soft: SOFT,
  default: DEFAULT,
  bold: BOLD,
  brutal: BRUTAL,
};

export function shadowSetForPreset(preset: ShadowPreset): ShadowSet {
  return SHADOW_SETS[preset] ?? DEFAULT;
}
