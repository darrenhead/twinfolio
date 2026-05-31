import { autoFixToAA } from "./a11y";
import { rotateHue } from "./color";
import { COLOR_TOKENS, type ThemeMeta, type ThemePayload, type ThemeTokens } from "./schema";

/**
 * Starter themes shipped with the Theme Studio. Each is a complete
 * {@link ThemePayload} (light + dark + meta) with AA-passing color pairs in
 * both modes.
 *
 *   - "Neutral" mirrors the foundation `app/theme.css` defaults verbatim, so
 *     the studio launches looking exactly like the freshly-scaffolded site.
 *   - "Warm Editorial" — amber/clay on cream, serif display.
 *   - "Vivid Tech" — electric indigo/cyan, mono-leaning.
 */

const SANS_STACK = `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
const SERIF_STACK = `ui-serif, Georgia, Cambria, "Times New Roman", serif`;
const MONO_STACK = `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;

// ─── Neutral — matches app/theme.css defaults exactly ───────────────────────
const NEUTRAL: ThemePayload = {
  theme: {
    "font-sans": SANS_STACK,
    "font-serif": SERIF_STACK,
    "font-mono": MONO_STACK,
    radius: "0.625rem",
    "letter-spacing": "0em",
    shadow: "default",
  },
  light: {
    background: "oklch(1 0 0)",
    foreground: "oklch(0.145 0 0)",
    card: "oklch(1 0 0)",
    "card-foreground": "oklch(0.145 0 0)",
    popover: "oklch(1 0 0)",
    "popover-foreground": "oklch(0.145 0 0)",
    primary: "oklch(0.205 0 0)",
    "primary-foreground": "oklch(0.985 0 0)",
    secondary: "oklch(0.97 0 0)",
    "secondary-foreground": "oklch(0.205 0 0)",
    muted: "oklch(0.97 0 0)",
    // Darkened from shadcn's 0.556 to clear 4.5:1 on the muted surface.
    "muted-foreground": "oklch(0.48 0 0)",
    accent: "oklch(0.97 0 0)",
    "accent-foreground": "oklch(0.205 0 0)",
    destructive: "oklch(0.577 0.245 27.325)",
    "destructive-foreground": "oklch(0.985 0 0)",
    // Decorative — stays subtle (advisory in the audit).
    border: "oklch(0.922 0 0)",
    // Load-bearing — darkened to clear 3:1 against white.
    input: "oklch(0.62 0 0)",
    ring: "oklch(0.62 0 0)",
    "chart-1": "oklch(0.646 0.222 41.116)",
    "chart-2": "oklch(0.6 0.118 184.704)",
    "chart-3": "oklch(0.398 0.07 227.392)",
    "chart-4": "oklch(0.828 0.189 84.429)",
    "chart-5": "oklch(0.769 0.188 70.08)",
    sidebar: "oklch(0.985 0 0)",
    "sidebar-foreground": "oklch(0.145 0 0)",
    "sidebar-primary": "oklch(0.205 0 0)",
    "sidebar-primary-foreground": "oklch(0.985 0 0)",
    "sidebar-accent": "oklch(0.97 0 0)",
    "sidebar-accent-foreground": "oklch(0.205 0 0)",
    "sidebar-border": "oklch(0.922 0 0)",
    "sidebar-ring": "oklch(0.62 0 0)",
  },
  dark: {
    background: "oklch(0.145 0 0)",
    foreground: "oklch(0.985 0 0)",
    card: "oklch(0.205 0 0)",
    "card-foreground": "oklch(0.985 0 0)",
    popover: "oklch(0.205 0 0)",
    "popover-foreground": "oklch(0.985 0 0)",
    primary: "oklch(0.922 0 0)",
    "primary-foreground": "oklch(0.205 0 0)",
    secondary: "oklch(0.269 0 0)",
    "secondary-foreground": "oklch(0.985 0 0)",
    muted: "oklch(0.269 0 0)",
    "muted-foreground": "oklch(0.708 0 0)",
    accent: "oklch(0.269 0 0)",
    "accent-foreground": "oklch(0.985 0 0)",
    destructive: "oklch(0.704 0.191 22.216)",
    "destructive-foreground": "oklch(0.18 0 0)",
    border: "oklch(0.45 0 0)",
    input: "oklch(0.55 0 0)",
    ring: "oklch(0.708 0 0)",
    "chart-1": "oklch(0.488 0.243 264.376)",
    "chart-2": "oklch(0.696 0.17 162.48)",
    "chart-3": "oklch(0.769 0.188 70.08)",
    "chart-4": "oklch(0.627 0.265 303.9)",
    "chart-5": "oklch(0.645 0.246 16.439)",
    sidebar: "oklch(0.205 0 0)",
    "sidebar-foreground": "oklch(0.985 0 0)",
    "sidebar-primary": "oklch(0.488 0.243 264.376)",
    "sidebar-primary-foreground": "oklch(0.985 0 0)",
    "sidebar-accent": "oklch(0.269 0 0)",
    "sidebar-accent-foreground": "oklch(0.985 0 0)",
    "sidebar-border": "oklch(0.45 0 0)",
    "sidebar-ring": "oklch(0.708 0 0)",
  },
};

// ─── Warm Editorial — amber/clay on cream, serif display ─────────────────────
const WARM_EDITORIAL: ThemePayload = {
  theme: {
    // Serif body for a genuine editorial feel — Georgia is installed everywhere
    // so the change is visible without loading a web font.
    "font-sans": SERIF_STACK,
    "font-serif": SERIF_STACK,
    "font-mono": MONO_STACK,
    radius: "0.5rem",
    "letter-spacing": "-0.01em",
    shadow: "soft",
  },
  light: {
    background: "oklch(0.985 0.008 85)",
    foreground: "oklch(0.24 0.02 60)",
    card: "oklch(0.995 0.006 85)",
    "card-foreground": "oklch(0.24 0.02 60)",
    popover: "oklch(0.995 0.006 85)",
    "popover-foreground": "oklch(0.24 0.02 60)",
    primary: "oklch(0.52 0.14 52)",
    "primary-foreground": "oklch(0.985 0.01 85)",
    secondary: "oklch(0.94 0.02 80)",
    "secondary-foreground": "oklch(0.32 0.03 58)",
    muted: "oklch(0.94 0.015 80)",
    "muted-foreground": "oklch(0.47 0.025 58)",
    accent: "oklch(0.9 0.045 70)",
    "accent-foreground": "oklch(0.3 0.04 52)",
    destructive: "oklch(0.55 0.2 27)",
    "destructive-foreground": "oklch(0.985 0.01 85)",
    border: "oklch(0.9 0.018 75)",
    input: "oklch(0.6 0.02 70)",
    ring: "oklch(0.52 0.14 52)",
    "chart-1": "oklch(0.62 0.16 52)",
    "chart-2": "oklch(0.6 0.13 25)",
    "chart-3": "oklch(0.58 0.1 95)",
    "chart-4": "oklch(0.55 0.12 140)",
    "chart-5": "oklch(0.5 0.11 300)",
    sidebar: "oklch(0.965 0.012 82)",
    "sidebar-foreground": "oklch(0.24 0.02 60)",
    "sidebar-primary": "oklch(0.52 0.14 52)",
    "sidebar-primary-foreground": "oklch(0.985 0.01 85)",
    "sidebar-accent": "oklch(0.9 0.045 70)",
    "sidebar-accent-foreground": "oklch(0.3 0.04 52)",
    "sidebar-border": "oklch(0.9 0.018 75)",
    "sidebar-ring": "oklch(0.52 0.14 52)",
  },
  dark: {
    background: "oklch(0.18 0.012 55)",
    foreground: "oklch(0.94 0.012 80)",
    card: "oklch(0.225 0.014 55)",
    "card-foreground": "oklch(0.94 0.012 80)",
    popover: "oklch(0.225 0.014 55)",
    "popover-foreground": "oklch(0.94 0.012 80)",
    primary: "oklch(0.74 0.13 60)",
    "primary-foreground": "oklch(0.2 0.03 52)",
    secondary: "oklch(0.3 0.02 58)",
    "secondary-foreground": "oklch(0.94 0.012 80)",
    muted: "oklch(0.3 0.02 58)",
    "muted-foreground": "oklch(0.74 0.018 75)",
    accent: "oklch(0.38 0.05 55)",
    "accent-foreground": "oklch(0.94 0.03 70)",
    destructive: "oklch(0.7 0.18 25)",
    "destructive-foreground": "oklch(0.2 0.04 27)",
    border: "oklch(0.42 0.02 60)",
    input: "oklch(0.52 0.02 60)",
    ring: "oklch(0.74 0.13 60)",
    "chart-1": "oklch(0.74 0.13 60)",
    "chart-2": "oklch(0.7 0.14 25)",
    "chart-3": "oklch(0.78 0.12 95)",
    "chart-4": "oklch(0.72 0.13 140)",
    "chart-5": "oklch(0.7 0.13 300)",
    sidebar: "oklch(0.225 0.014 55)",
    "sidebar-foreground": "oklch(0.94 0.012 80)",
    "sidebar-primary": "oklch(0.74 0.13 60)",
    "sidebar-primary-foreground": "oklch(0.2 0.03 52)",
    "sidebar-accent": "oklch(0.38 0.05 55)",
    "sidebar-accent-foreground": "oklch(0.94 0.03 70)",
    "sidebar-border": "oklch(0.42 0.02 60)",
    "sidebar-ring": "oklch(0.74 0.13 60)",
  },
};

// ─── Vivid Tech — electric indigo + cyan, sharp, mono-leaning ────────────────
const VIVID_TECH: ThemePayload = {
  theme: {
    "font-sans": `"Inter", ${SANS_STACK}`,
    "font-serif": SERIF_STACK,
    "font-mono": `"JetBrains Mono", "IBM Plex Mono", ${MONO_STACK}`,
    radius: "0.25rem",
    "letter-spacing": "0em",
    shadow: "bold",
  },
  light: {
    background: "oklch(0.99 0.004 250)",
    foreground: "oklch(0.2 0.03 265)",
    card: "oklch(1 0 0)",
    "card-foreground": "oklch(0.2 0.03 265)",
    popover: "oklch(1 0 0)",
    "popover-foreground": "oklch(0.2 0.03 265)",
    primary: "oklch(0.5 0.24 264)",
    "primary-foreground": "oklch(0.985 0.01 250)",
    secondary: "oklch(0.95 0.02 250)",
    "secondary-foreground": "oklch(0.3 0.06 264)",
    muted: "oklch(0.95 0.015 250)",
    "muted-foreground": "oklch(0.46 0.04 264)",
    accent: "oklch(0.9 0.06 200)",
    "accent-foreground": "oklch(0.28 0.08 230)",
    destructive: "oklch(0.55 0.22 25)",
    "destructive-foreground": "oklch(0.985 0.01 250)",
    border: "oklch(0.9 0.015 250)",
    input: "oklch(0.66 0.03 250)",
    ring: "oklch(0.5 0.24 264)",
    "chart-1": "oklch(0.55 0.24 264)",
    "chart-2": "oklch(0.6 0.16 200)",
    "chart-3": "oklch(0.58 0.18 150)",
    "chart-4": "oklch(0.6 0.2 320)",
    "chart-5": "oklch(0.62 0.2 30)",
    sidebar: "oklch(0.97 0.01 255)",
    "sidebar-foreground": "oklch(0.2 0.03 265)",
    "sidebar-primary": "oklch(0.5 0.24 264)",
    "sidebar-primary-foreground": "oklch(0.985 0.01 250)",
    "sidebar-accent": "oklch(0.9 0.06 200)",
    "sidebar-accent-foreground": "oklch(0.28 0.08 230)",
    "sidebar-border": "oklch(0.9 0.015 250)",
    "sidebar-ring": "oklch(0.5 0.24 264)",
  },
  dark: {
    background: "oklch(0.16 0.02 265)",
    foreground: "oklch(0.96 0.01 250)",
    card: "oklch(0.21 0.025 265)",
    "card-foreground": "oklch(0.96 0.01 250)",
    popover: "oklch(0.21 0.025 265)",
    "popover-foreground": "oklch(0.96 0.01 250)",
    primary: "oklch(0.72 0.18 264)",
    "primary-foreground": "oklch(0.18 0.04 265)",
    secondary: "oklch(0.28 0.03 265)",
    "secondary-foreground": "oklch(0.96 0.01 250)",
    muted: "oklch(0.28 0.03 265)",
    "muted-foreground": "oklch(0.75 0.03 250)",
    accent: "oklch(0.42 0.1 210)",
    "accent-foreground": "oklch(0.96 0.04 200)",
    destructive: "oklch(0.7 0.19 25)",
    "destructive-foreground": "oklch(0.18 0.04 25)",
    border: "oklch(0.42 0.03 265)",
    input: "oklch(0.52 0.03 265)",
    ring: "oklch(0.72 0.18 264)",
    "chart-1": "oklch(0.72 0.18 264)",
    "chart-2": "oklch(0.74 0.15 200)",
    "chart-3": "oklch(0.74 0.16 150)",
    "chart-4": "oklch(0.72 0.18 320)",
    "chart-5": "oklch(0.74 0.18 30)",
    sidebar: "oklch(0.21 0.025 265)",
    "sidebar-foreground": "oklch(0.96 0.01 250)",
    "sidebar-primary": "oklch(0.72 0.18 264)",
    "sidebar-primary-foreground": "oklch(0.18 0.04 265)",
    "sidebar-accent": "oklch(0.42 0.1 210)",
    "sidebar-accent-foreground": "oklch(0.96 0.04 200)",
    "sidebar-border": "oklch(0.42 0.03 265)",
    "sidebar-ring": "oklch(0.72 0.18 264)",
  },
};

export type PresetEntry = {
  name: string;
  payload: ThemePayload;
};

/** Rotate every color token in a mode by one shared angle, preserving the
 *  palette's internal hue relationships (primary↔accent offset, etc.). */
function rotateAllTokens(tokens: ThemeTokens, delta: number): ThemeTokens {
  const out = { ...tokens } as Record<string, string>;
  for (const key of COLOR_TOKENS) {
    const v = out[key];
    if (typeof v === "string") out[key] = rotateHue(v, delta);
  }
  return out as ThemeTokens;
}

/**
 * Derive a cohesive preset by hue-rotating a known-good base and running the
 * result through {@link autoFixToAA} — the same fixer the A11y panel and the
 * "Surprise me" remixer use. This lets us ship a richer starter palette without
 * hand-tuning ~64 tokens per theme: lightness/chroma (and therefore contrast)
 * largely survive a hue rotation, and the fixer guarantees every pair lands AA.
 */
function remixPreset(
  name: string,
  base: ThemePayload,
  delta: number,
  overrides?: Partial<ThemeMeta>,
): PresetEntry {
  const rotated: ThemePayload = {
    theme: { ...base.theme, ...overrides },
    light: rotateAllTokens(base.light, delta),
    dark: rotateAllTokens(base.dark, delta),
  };
  return { name, payload: autoFixToAA(rotated).payload };
}

export const PRESETS: PresetEntry[] = [
  { name: "Neutral", payload: NEUTRAL },
  { name: "Warm Editorial", payload: WARM_EDITORIAL },
  { name: "Vivid Tech", payload: VIVID_TECH },
  // Hue-rotated from Vivid Tech (primary ≈ 264°), AA-fixed at build. Each also
  // carries a distinct radius / shadow / font-sans so the whole feel — not just
  // the colors — changes when you switch presets.
  remixPreset("Ocean", VIVID_TECH, -54, { radius: "1rem", shadow: "soft", "font-sans": SANS_STACK }), // ~210° teal
  remixPreset("Forest", VIVID_TECH, -114, { radius: "0.375rem", shadow: "none", "font-sans": SERIF_STACK }), // ~150° green
  remixPreset("Crimson", VIVID_TECH, 112, { radius: "0.25rem", shadow: "brutal", "font-sans": SANS_STACK }), // ~16° red
  remixPreset("Grape", VIVID_TECH, 60, { radius: "0.75rem", shadow: "default", "font-sans": SANS_STACK }), // ~324° violet
  remixPreset("Amber", VIVID_TECH, 156, { radius: "0.5rem", shadow: "soft", "font-sans": SERIF_STACK }), // ~60° gold
  remixPreset("Rose", VIVID_TECH, 96, { radius: "1rem", shadow: "soft", "font-sans": SANS_STACK }), // ~360° pink
  // Monospace + razor-sharp corners over the neutral palette.
  remixPreset("Mono", NEUTRAL, 0, { radius: "0rem", shadow: "none", "font-sans": MONO_STACK }),
];

export const DEFAULT_PRESET = PRESETS[0];

/** Pick a random preset that isn't the one currently shown. */
export function pickRandomPreset(current: ThemePayload): PresetEntry {
  const others = PRESETS.filter((p) => p.payload !== current);
  const pool = others.length > 0 ? others : PRESETS;
  return pool[Math.floor(Math.random() * pool.length)];
}

/** The four most distinctive light-mode colors for a preset (swatch row). */
export function presetSwatches(preset: PresetEntry): string[] {
  const { light } = preset.payload;
  return [light.background, light.primary, light.accent, light.foreground];
}
