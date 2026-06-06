/**
 * Colour-space helpers for the voice orb's mesh gradient. The orb derives a
 * small analogous palette from the owner's single brand `--primary` token by
 * rotating its hue in HSL space, so a one-colour theme still reads alive and
 * multi-tonal. Kept pure (no DOM, no React) so it's unit-testable on its own.
 */

/** An [r, g, b] triple, each channel 0..255. */
export type RGB = [number, number, number];

/** RGB (0..255 per channel) → HSL with hue in degrees [0,360), s/l in [0,1]. */
export function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return [h, s, l];
}

/** HSL (h in degrees, s/l in [0,1]) → RGB with each channel 0..255 (unrounded). */
export function hslToRgb(h: number, s: number, l: number): RGB {
  const hp = h / 360;
  const hue = (p: number, q: number, t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [hue(p, q, hp + 1 / 3) * 255, hue(p, q, hp) * 255, hue(p, q, hp - 1 / 3) * 255];
}
