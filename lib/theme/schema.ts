import { z } from "zod";

/**
 * Theme token surface — a faithful port of the darrenhead.com Theme Studio
 * engine, trimmed to Twinfolio's needs.
 *
 * Storage convention: every color token is kept as the full CSS color
 * function string — e.g. `oklch(0.488 0.243 264.376)` or
 * `oklch(1 0 0 / 10%)`. This matches what shadcn emits since the Tailwind v4
 * migration, so values can be written straight into `:root { --token: <value>; }`
 * without further wrapping.
 *
 * This is the source of truth for the editor, the live preview, and the CSS
 * exporters. Add a token here first — the rest of the studio is metadata-driven.
 */
export const COLOR_TOKENS = [
  "background",
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "destructive",
  "destructive-foreground",
  "border",
  "input",
  "ring",
  "chart-1",
  "chart-2",
  "chart-3",
  "chart-4",
  "chart-5",
  "sidebar",
  "sidebar-foreground",
  "sidebar-primary",
  "sidebar-primary-foreground",
  "sidebar-accent",
  "sidebar-accent-foreground",
  "sidebar-border",
  "sidebar-ring",
] as const;

export type ColorToken = (typeof COLOR_TOKENS)[number];

// These values are written RAW into app/theme.css as `--token: <value>;`, so
// reject any character that could break out of the declaration / inject rules.
const CSS_SAFE = /^[^;{}@<>]+$/;
const colorValue = z.string().min(1).regex(CSS_SAFE, "invalid CSS color value");
const cssSafeString = (msg: string) => z.string().min(1).regex(CSS_SAFE, msg);

export const themeTokensSchema = z.object({
  background: colorValue,
  foreground: colorValue,
  card: colorValue,
  "card-foreground": colorValue,
  popover: colorValue,
  "popover-foreground": colorValue,
  primary: colorValue,
  "primary-foreground": colorValue,
  secondary: colorValue,
  "secondary-foreground": colorValue,
  muted: colorValue,
  "muted-foreground": colorValue,
  accent: colorValue,
  "accent-foreground": colorValue,
  destructive: colorValue,
  "destructive-foreground": colorValue,
  border: colorValue,
  input: colorValue,
  ring: colorValue,
  "chart-1": colorValue,
  "chart-2": colorValue,
  "chart-3": colorValue,
  "chart-4": colorValue,
  "chart-5": colorValue,
  sidebar: colorValue,
  "sidebar-foreground": colorValue,
  "sidebar-primary": colorValue,
  "sidebar-primary-foreground": colorValue,
  "sidebar-accent": colorValue,
  "sidebar-accent-foreground": colorValue,
  "sidebar-border": colorValue,
  "sidebar-ring": colorValue,
});

export type ThemeTokens = z.infer<typeof themeTokensSchema>;

/**
 * Named shadow intensity preset. Five steps from `none` (flat) through
 * `brutal` (hard offsets, no blur). Each preset expands at apply time into a
 * set of `--shadow-*` vars so Tailwind v4's `shadow-sm`/`shadow-md`/etc.
 * utilities pick up the right values automatically.
 */
export const SHADOW_PRESETS = ["none", "soft", "default", "bold", "brutal"] as const;
export type ShadowPreset = (typeof SHADOW_PRESETS)[number];

export const DEFAULT_SHADOW: ShadowPreset = "default";

/** Coerce an arbitrary value to a known ShadowPreset, clamping unknowns. */
export function normalizeShadowPreset(value: unknown): ShadowPreset {
  return typeof value === "string" && (SHADOW_PRESETS as readonly string[]).includes(value)
    ? (value as ShadowPreset)
    : DEFAULT_SHADOW;
}

export const themeMetaSchema = z.object({
  "font-sans": cssSafeString("invalid font-sans stack"),
  "font-serif": cssSafeString("invalid font-serif stack"),
  "font-mono": cssSafeString("invalid font-mono stack"),
  /** Single radius source; sm/md/lg/xl are derived in @theme inline. */
  radius: cssSafeString("invalid radius"),
  "letter-spacing": z.string().regex(CSS_SAFE, "invalid letter-spacing").default("0em"),
  shadow: z.enum(SHADOW_PRESETS).optional(),
});

export type ThemeMeta = z.infer<typeof themeMetaSchema>;

export const themePayloadSchema = z.object({
  light: themeTokensSchema,
  dark: themeTokensSchema,
  theme: themeMetaSchema,
});

export type ThemePayload = z.infer<typeof themePayloadSchema>;

export type ThemeMode = "light" | "dark";

/**
 * Grouping used by the Colors panel. Pure presentational — order here drives
 * the order in the UI.
 */
export const COLOR_TOKEN_GROUPS: ReadonlyArray<{
  label: string;
  tokens: ReadonlyArray<ColorToken>;
}> = [
  { label: "Base", tokens: ["background", "foreground"] },
  { label: "Card", tokens: ["card", "card-foreground"] },
  { label: "Popover", tokens: ["popover", "popover-foreground"] },
  { label: "Primary", tokens: ["primary", "primary-foreground"] },
  { label: "Secondary", tokens: ["secondary", "secondary-foreground"] },
  { label: "Muted", tokens: ["muted", "muted-foreground"] },
  { label: "Accent", tokens: ["accent", "accent-foreground"] },
  { label: "Destructive", tokens: ["destructive", "destructive-foreground"] },
  { label: "Borders & rings", tokens: ["border", "input", "ring"] },
  { label: "Charts", tokens: ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"] },
  {
    label: "Sidebar",
    tokens: [
      "sidebar",
      "sidebar-foreground",
      "sidebar-primary",
      "sidebar-primary-foreground",
      "sidebar-accent",
      "sidebar-accent-foreground",
      "sidebar-border",
      "sidebar-ring",
    ],
  },
] as const;
