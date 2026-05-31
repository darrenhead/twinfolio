import { autoFixToAA } from "./a11y";
import { rotateHue } from "./color";
import { pickRandomPreset } from "./presets";
import { COLOR_TOKENS, SHADOW_PRESETS, type ShadowPreset, type ThemePayload, type ThemeTokens } from "./schema";

/** Sensible radius pool for remixes. */
const RADII = ["0rem", "0.375rem", "0.5rem", "0.625rem", "0.75rem", "1rem"];

/** System-safe font-sans stacks — picked so the change is VISIBLE without
 *  loading a web font (Georgia / a mono family are installed everywhere). */
const FONT_STACKS = [
  `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`,
  `ui-serif, Georgia, Cambria, "Times New Roman", serif`,
  `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`,
];

function pick<T>(arr: ReadonlyArray<T>): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** Rotate every color token in a mode by the same angle, preserving the
 *  palette's internal hue relationships (primary↔accent offset, etc.). */
function rotateTokens(tokens: ThemeTokens, delta: number): ThemeTokens {
  const out = { ...tokens } as Record<string, string>;
  for (const key of COLOR_TOKENS) {
    const v = out[key];
    if (typeof v === "string") out[key] = rotateHue(v, delta);
  }
  return out as ThemeTokens;
}

export type RandomTheme = {
  payload: ThemePayload;
  label: string;
};

/**
 * The "Surprise me" / randomize action.
 *
 * ~40% of the time it returns a clean preset as-is (a known-good, fully
 * accessible theme). The rest of the time it *remixes* a random preset:
 *   - every color's hue is rotated by one shared angle — novel palette, but
 *     the hue relationships and the preset's tested contrast largely survive
 *     (see {@link rotateHue}), so results stay coherent rather than noise;
 *   - radius + shadow are re-rolled from the curated lists.
 *
 * Hue rotation preserves OKLCH lightness, but sRGB gamut-clipping on saturated
 * colors can still nudge a pair below AA — so the remix is always run through
 * {@link autoFixToAA} (the same fixer the A11y panel uses) so every result
 * lands at AA with hue + chroma preserved.
 */
export function randomizeTheme(current: ThemePayload): RandomTheme {
  const preset = pickRandomPreset(current);

  if (Math.random() < 0.4) {
    return { payload: preset.payload, label: preset.name };
  }

  // 60–300°: big enough to look different, never a no-op or a full loop.
  const delta = 60 + Math.floor(Math.random() * 241);
  const shadow: ShadowPreset = pick(SHADOW_PRESETS);

  const remixed: ThemePayload = {
    theme: {
      ...preset.payload.theme,
      radius: pick(RADII),
      shadow,
      // Re-roll the body font too, so a remix changes the whole feel — not just
      // the palette and corners.
      "font-sans": pick(FONT_STACKS),
    },
    light: rotateTokens(preset.payload.light, delta),
    dark: rotateTokens(preset.payload.dark, delta),
  };

  const { payload } = autoFixToAA(remixed);
  return { payload, label: "Random remix" };
}
