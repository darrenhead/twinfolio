import { describe, expect, it } from "vitest";

import { deriveSiteBudget, type OpenRouterUsage } from "@/lib/usage/openrouter";

// deriveSiteBudget reduces the owner's spend to a PUBLIC-SAFE percentage — the
// only OpenRouter-derived number a non-owner may see. It must never leak dollars
// and must refuse to compute when the key is uncapped (nothing to reveal).

function makeUsage(overrides: Partial<OpenRouterUsage> = {}): OpenRouterUsage {
  return {
    usageToday: 0,
    usageWeek: 0,
    usageMonth: 0,
    usageTotal: 0,
    limit: 100,
    remaining: 100,
    isFreeTier: false,
    label: "sk-or-…",
    ...overrides,
  };
}

describe("deriveSiteBudget — public-safe % of the spend limit used", () => {
  it("returns null when there's no usage data (demo mode)", () => {
    expect(deriveSiteBudget(null)).toBeNull();
  });

  it("returns null when the key is UNCAPPED (no limit → nothing to reveal)", () => {
    expect(deriveSiteBudget(makeUsage({ limit: null, remaining: null }))).toBeNull();
  });

  it("returns null when the limit is zero (avoids divide-by-zero)", () => {
    expect(deriveSiteBudget(makeUsage({ limit: 0 }))).toBeNull();
  });

  it("computes the percentage of the limit consumed", () => {
    // $40 used of a $100 limit → 40%.
    expect(deriveSiteBudget(makeUsage({ limit: 100, remaining: 60 }))?.pctUsed).toBe(40);
  });

  it("rounds to one decimal place", () => {
    // 1/3 used → 33.3%.
    expect(deriveSiteBudget(makeUsage({ limit: 3, remaining: 2 }))?.pctUsed).toBe(33.3);
  });

  it("clamps a fully-spent key to 100 and never goes negative", () => {
    expect(deriveSiteBudget(makeUsage({ limit: 100, remaining: 0 }))?.pctUsed).toBe(100);
    // remaining > limit (e.g. after a top-up) must not yield a negative %.
    expect(deriveSiteBudget(makeUsage({ limit: 100, remaining: 150 }))?.pctUsed).toBe(0);
  });

  it("exposes only a percentage — no dollar fields on the result", () => {
    const budget = deriveSiteBudget(makeUsage({ limit: 100, remaining: 25 }));
    expect(Object.keys(budget ?? {})).toEqual(["pctUsed"]);
  });
});
