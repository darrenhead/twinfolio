import { describe, expect, it } from "vitest";

import { type RGB, hslToRgb, rgbToHsl } from "@/lib/interview/orb-color";

describe("rgbToHsl", () => {
  it("maps the primaries to their canonical hues at full saturation", () => {
    expect(rgbToHsl([255, 0, 0])).toEqual([0, 1, 0.5]);
    expect(rgbToHsl([0, 255, 0])).toEqual([120, 1, 0.5]);
    expect(rgbToHsl([0, 0, 255])).toEqual([240, 1, 0.5]);
  });

  it("treats greys as zero-saturation (hue collapses to 0)", () => {
    expect(rgbToHsl([0, 0, 0])).toEqual([0, 0, 0]);
    expect(rgbToHsl([255, 255, 255])).toEqual([0, 0, 1]);
    const [h, s, l] = rgbToHsl([128, 128, 128]);
    expect(h).toBe(0);
    expect(s).toBe(0);
    expect(l).toBeCloseTo(0.502, 3);
  });

  it("wraps the hue past blue back toward red (the g < b branch)", () => {
    // Magenta sits between blue and red — exercises the max===r, g<b wrap to +6.
    const [h, s, l] = rgbToHsl([255, 0, 255]);
    expect(h).toBe(300);
    expect(s).toBe(1);
    expect(l).toBe(0.5);
  });

  it("keeps hue within [0, 360)", () => {
    for (const rgb of [
      [12, 200, 5],
      [200, 12, 80],
      [5, 80, 200],
      [30, 41, 59],
    ] as RGB[]) {
      const [h] = rgbToHsl(rgb);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(360);
    }
  });
});

describe("hslToRgb", () => {
  it("reconstructs the primaries from their hues", () => {
    expect(hslToRgb(0, 1, 0.5)).toEqual([255, 0, 0]);
    expect(hslToRgb(120, 1, 0.5)).toEqual([0, 255, 0]);
    expect(hslToRgb(240, 1, 0.5)).toEqual([0, 0, 255]);
  });

  it("returns an even grey when saturation is zero (hue is irrelevant)", () => {
    expect(hslToRgb(0, 0, 0)).toEqual([0, 0, 0]);
    expect(hslToRgb(210, 0, 1)).toEqual([255, 255, 255]);
    expect(hslToRgb(47, 0, 0.5)).toEqual([127.5, 127.5, 127.5]);
  });
});

describe("rgbToHsl ∘ hslToRgb round-trip", () => {
  // Conversions are exact inverses up to float error, so a round-trip must
  // recover the original channels (rounded). Includes the brand navy the orb
  // actually derives its palette from.
  const samples: RGB[] = [
    [30, 41, 59],
    [99, 102, 241],
    [16, 185, 129],
    [244, 63, 94],
    [255, 255, 255],
    [0, 0, 0],
    [123, 45, 200],
  ];

  for (const rgb of samples) {
    it(`recovers [${rgb.join(", ")}]`, () => {
      const [h, s, l] = rgbToHsl(rgb);
      const back = hslToRgb(h, s, l).map(Math.round);
      expect(back).toEqual(rgb);
    });
  }
});
