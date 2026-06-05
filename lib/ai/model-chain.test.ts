import { describe, expect, it } from "vitest";

import { resolveModelChain } from "@/lib/ai/model-chain";

describe("resolveModelChain — OpenRouter billing safety", () => {
  const FREE = "moonshotai/kimi-k2.6:free";
  const PAID = ["anthropic/claude-3.5-haiku", "openai/gpt-4o-mini"];

  it("pins to ONLY the default when fallbacks are OFF (no paid fallback reachable)", () => {
    // The core money-safety rule: a rate-limited free default must NOT route to
    // a paid fallback. Even with paid fallbacks configured, off → just [default].
    expect(resolveModelChain(FREE, PAID, false)).toEqual([FREE]);
  });

  it("builds default-first chain when fallbacks are ON", () => {
    expect(resolveModelChain(FREE, PAID, true)).toEqual([FREE, ...PAID]);
  });

  it("returns just [default] when fallbacks ON but none configured", () => {
    expect(resolveModelChain(FREE, [], true)).toEqual([FREE]);
  });

  it("dedupes when the default also appears in the fallbacks (default stays first)", () => {
    expect(resolveModelChain(FREE, [FREE, ...PAID], true)).toEqual([FREE, ...PAID]);
  });

  it("drops empty fallback entries from the chain", () => {
    expect(resolveModelChain(FREE, ["", PAID[0], ""], true)).toEqual([FREE, PAID[0]]);
  });

  it("returns undefined when there is no default and fallbacks are off", () => {
    expect(resolveModelChain("", PAID, false)).toBeUndefined();
  });

  it("returns undefined when default is empty even with fallbacks on but none usable", () => {
    expect(resolveModelChain("", [], true)).toBeUndefined();
  });
});
