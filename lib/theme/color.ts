import { converter, formatHex, parse as parseColor, type Oklch } from "culori";

/**
 * OKLCH-first color utilities for the Theme Studio (ported from
 * darrenhead.com).
 *
 * Storage convention: every color token is kept as a full CSS color function
 * string — e.g. `oklch(0.488 0.243 264.376)` or `oklch(1 0 0 / 95%)`. This
 * matches what shadcn emits since the Tailwind v4 migration and means the
 * values can be written straight into `:root { --token: <value>; }` without
 * further wrapping.
 *
 * Conversions go through culori so HEX exports are accurate across the full
 * sRGB and P3 gamuts.
 */

const toOklch = converter("oklch");

export type OklchTriplet = { l: number; c: number; h: number; alpha?: number };

/** Round to 3 decimals — matches shadcn's canonical formatting. */
function r3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

/**
 * Format an OKLCH value as the canonical CSS string. Alpha is rendered as a
 * percentage (`/ 95%`) to match shadcn's house style and omitted when fully
 * opaque.
 */
export function formatOklch({ l, c, h, alpha }: OklchTriplet): string {
  const lp = r3(l);
  const cp = r3(c);
  const hp = Number.isFinite(h) ? r3(h) : 0;
  if (alpha === undefined || alpha >= 0.999) {
    return `oklch(${lp} ${cp} ${hp})`;
  }
  const ap = Math.round(alpha * 100);
  return `oklch(${lp} ${cp} ${hp} / ${ap}%)`;
}

/**
 * Parse any CSS color string and return its OKLCH representation. Returns
 * `null` for malformed input so callers can fall back instead of throwing on
 * every keystroke in a color picker.
 */
export function toOklchTriplet(value: string): OklchTriplet | null {
  const parsed = parseColor(value);
  if (!parsed) return null;
  const ok = toOklch(parsed) as Oklch | undefined;
  if (!ok || !Number.isFinite(ok.l)) return null;
  return {
    l: ok.l,
    c: ok.c ?? 0,
    h: ok.h ?? 0,
    alpha: ok.alpha,
  };
}

/** Round-trip a CSS color string through OKLCH formatting. */
export function normalizeToOklch(value: string): string | null {
  const trip = toOklchTriplet(value);
  return trip ? formatOklch(trip) : null;
}

/** OKLCH → HEX. Loses alpha information beyond 8-bit precision. */
export function toHex(value: string): string | null {
  const parsed = parseColor(value);
  if (!parsed) return null;
  return formatHex(parsed) ?? null;
}

/**
 * Rotate one color's hue in OKLCH by `delta` degrees, preserving lightness
 * (L) and chroma (C). Rotating hue in a perceptual space keeps the color's
 * relative luminance — and therefore its WCAG contrast against its pair —
 * roughly stable. Anything culori can't parse passes through untouched.
 */
export function rotateHue(value: string, delta: number): string {
  const t = toOklchTriplet(value);
  if (!t || !Number.isFinite(t.h)) return value;
  const rotated: OklchTriplet = { ...t, h: (((t.h + delta) % 360) + 360) % 360 };
  return formatOklch(rotated);
}

/**
 * Build a small CSS color preview value (used in picker swatches). Returns the
 * input verbatim if culori can parse it; otherwise a safe fallback so the
 * swatch never disappears entirely on a transient invalid value.
 */
export function previewableColor(value: string): string {
  return parseColor(value) ? value : "transparent";
}
