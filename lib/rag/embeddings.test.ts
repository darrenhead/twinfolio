import { describe, expect, it } from "vitest";

import { batchByChars } from "@/lib/rag/embeddings";

// The embeddings endpoint caps a whole request at 300K tokens; batchByChars is
// what keeps a book-sized corpus from being sent as one giant request
// (regression: a ~420K-token corpus failed the entire index build with
// "maximum request size is 300000 tokens per request").
describe("batchByChars", () => {
  it("returns one batch when everything fits", () => {
    expect(batchByChars(["a", "b", "c"], 100)).toEqual([["a", "b", "c"]]);
  });

  it("splits when the running total would exceed the budget", () => {
    const v = ["aaaa", "bbbb", "cccc", "dddd"]; // 4 chars each
    expect(batchByChars(v, 8)).toEqual([
      ["aaaa", "bbbb"],
      ["cccc", "dddd"],
    ]);
  });

  it("never drops or reorders values", () => {
    const v = Array.from({ length: 1000 }, (_, i) => "x".repeat(1400) + i);
    const batches = batchByChars(v, 600_000);
    expect(batches.length).toBeGreaterThan(1);
    expect(batches.flat()).toEqual(v);
    for (const b of batches) {
      const total = b.reduce((n, s) => n + s.length, 0);
      expect(total).toBeLessThanOrEqual(600_000);
    }
  });

  it("puts a single over-budget value in its own batch rather than losing it", () => {
    expect(batchByChars(["small", "x".repeat(50), "small2"], 10)).toEqual([
      ["small"],
      ["x".repeat(50)],
      ["small2"],
    ]);
  });

  it("returns [] for no values", () => {
    expect(batchByChars([], 10)).toEqual([]);
  });
});
