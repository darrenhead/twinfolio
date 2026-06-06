import { describe, expect, it } from "vitest";

import { CHIP_POOL, sample } from "@/lib/theme/vibe-pool";

describe("sample", () => {
  it("returns exactly n items when n is below the pool length", () => {
    expect(sample(CHIP_POOL, 6)).toHaveLength(6);
  });

  it("caps at the pool length when n exceeds it", () => {
    expect(sample(CHIP_POOL, CHIP_POOL.length + 5)).toHaveLength(CHIP_POOL.length);
  });

  it("returns an empty array for n = 0", () => {
    expect(sample(CHIP_POOL, 0)).toEqual([]);
  });

  it("returns only items drawn from the pool", () => {
    for (const item of sample(CHIP_POOL, 6)) {
      expect(CHIP_POOL).toContain(item);
    }
  });

  it("returns unique items — no duplicates", () => {
    const picked = sample(CHIP_POOL, CHIP_POOL.length);
    expect(new Set(picked).size).toBe(picked.length);
  });

  it("does not mutate the input pool", () => {
    const before = [...CHIP_POOL];
    sample(CHIP_POOL, 6);
    expect([...CHIP_POOL]).toEqual(before);
  });

  it("works on a small generic pool", () => {
    const out = sample([1, 2, 3], 2);
    expect(out).toHaveLength(2);
    expect(new Set(out).size).toBe(2);
    out.forEach((n) => expect([1, 2, 3]).toContain(n));
  });
});
