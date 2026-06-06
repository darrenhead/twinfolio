import { describe, expect, it } from "vitest";

import {
  MAX_MODELS_IN_CHAIN,
  SUGGESTED_FALLBACKS,
  isFreeModel,
  resolveModelChain,
} from "@/lib/ai/model-chain";

describe("isFreeModel", () => {
  it("flags only the :free tier", () => {
    expect(isFreeModel("meta-llama/llama-3.3-70b-instruct:free")).toBe(true);
    expect(isFreeModel("moonshotai/kimi-k2.6:free")).toBe(true);
    expect(isFreeModel("google/gemini-2.5-flash")).toBe(false);
    expect(isFreeModel("anthropic/claude-3.5-haiku")).toBe(false);
  });
});

describe("resolveModelChain — owner-configured, tier-safe", () => {
  const PAID_DEFAULT = "google/gemini-2.5-flash";
  const PAID_FALLBACKS = ["anthropic/claude-3.5-haiku", "openai/gpt-4o-mini"];
  const FREE_DEFAULT = "moonshotai/kimi-k2.6:free";

  // ── PAID default: money-safety ──
  it("pins a PAID default to itself when fallbacks are OFF (no paid fallback reachable)", () => {
    expect(resolveModelChain(PAID_DEFAULT, PAID_FALLBACKS, false)).toEqual([PAID_DEFAULT]);
  });

  it("uses the owner's fallbacks when a PAID default has fallbacks ON", () => {
    expect(resolveModelChain(PAID_DEFAULT, PAID_FALLBACKS, true)).toEqual([
      PAID_DEFAULT,
      ...PAID_FALLBACKS,
    ]);
  });

  // ── FREE default: free-only, never paid, no hardcoded models ──
  it("a FREE default with no fallbacks is just itself (nothing injected)", () => {
    expect(resolveModelChain(FREE_DEFAULT, [], false)).toEqual([FREE_DEFAULT]);
  });

  it("a FREE default keeps the owner's FREE fallbacks and DROPS paid ones", () => {
    const free = "meta-llama/llama-3.3-70b-instruct:free";
    expect(resolveModelChain(FREE_DEFAULT, [free, ...PAID_FALLBACKS], true)).toEqual([
      FREE_DEFAULT,
      free,
    ]);
  });

  // ── shared ──
  it("caps the chain at MAX_MODELS_IN_CHAIN (OpenRouter rejects more)", () => {
    const many = ["b/2", "c/3", "d/4", "e/5"];
    expect(resolveModelChain("a/1", many, true)).toHaveLength(MAX_MODELS_IN_CHAIN);
    expect(resolveModelChain("a/1", many, true)).toEqual(["a/1", "b/2", "c/3"]);
  });

  it("dedupes the default out of the fallbacks (default stays first)", () => {
    expect(resolveModelChain(PAID_DEFAULT, [PAID_DEFAULT, ...PAID_FALLBACKS], true)).toEqual([
      PAID_DEFAULT,
      ...PAID_FALLBACKS,
    ]);
  });

  it("returns undefined when there is no default", () => {
    expect(resolveModelChain("", PAID_FALLBACKS, false)).toBeUndefined();
    expect(resolveModelChain("", [], true)).toBeUndefined();
  });
});

describe("SUGGESTED_FALLBACKS", () => {
  it("is a small non-empty list (UI starting point, not auto-injected)", () => {
    expect(SUGGESTED_FALLBACKS.length).toBeGreaterThan(0);
    expect(SUGGESTED_FALLBACKS.length).toBeLessThan(MAX_MODELS_IN_CHAIN);
  });
});
