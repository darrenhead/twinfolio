import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { InMemoryUsageStore, RedisUsageStore, redisCredsFromEnv } from "@/lib/usage/store";

// The counting layer behind the meter. Two adapters, one interface: the
// in-memory default (rolling windows, fail-never) and the Upstash Redis store
// (day-bucketed counters, fail-open). The meter's policy is tested separately in
// meter.test.ts — here we prove the buckets add up and degrade safely.

const DAY_MS = 24 * 60 * 60 * 1000;
const KEY = "hashed-visitor-key";

describe("InMemoryUsageStore", () => {
  it("is not persistent (per-instance)", () => {
    expect(new InMemoryUsageStore().persistent).toBe(false);
  });

  it("accrues a charge against both the site and the visitor bucket", async () => {
    const store = new InMemoryUsageStore();
    await store.charge(KEY, 1, 1500);
    await store.charge(KEY, 1, 500);

    const site = await store.getSite();
    const visitor = await store.getVisitor(KEY);
    expect(site).toMatchObject({ turns: 2, tokens: 2000 });
    expect(visitor).toMatchObject({ turns: 2, tokens: 2000 });
  });

  it("keeps each visitor's turns separate, but sums them site-wide", async () => {
    const store = new InMemoryUsageStore();
    await store.charge("alice", 1, 1000);
    await store.charge("bob", 1, 1000);

    expect((await store.getVisitor("alice")).turns).toBe(1);
    expect((await store.getVisitor("bob")).turns).toBe(1);
    expect((await store.getSite()).turns).toBe(2);
  });

  it("does NOT create a stored bucket when reading an unknown visitor", async () => {
    const store = new InMemoryUsageStore();
    const first = await store.getVisitor("ghost");
    expect(first).toMatchObject({ turns: 0, tokens: 0 });
    // A read must not leak into the site total.
    expect((await store.getSite()).turns).toBe(0);
  });

  it("adjustTokens reconciles tokens and clamps at zero (never negative)", async () => {
    const store = new InMemoryUsageStore();
    await store.charge(KEY, 1, 1500);
    await store.adjustTokens(KEY, 400); // real usage exceeded the estimate
    expect((await store.getSite()).tokens).toBe(1900);
    expect((await store.getVisitor(KEY)).tokens).toBe(1900);

    await store.adjustTokens(KEY, -99_999); // an over-large refund
    expect((await store.getSite()).tokens).toBe(0);
    expect((await store.getVisitor(KEY)).tokens).toBe(0);
  });

  it("exposes a resetAt exactly 24h after the window started", async () => {
    const store = new InMemoryUsageStore();
    const before = Date.now();
    const { resetAt } = await store.getSite();
    expect(resetAt).toBeGreaterThanOrEqual(before + DAY_MS - 5);
    expect(resetAt).toBeLessThanOrEqual(Date.now() + DAY_MS);
  });
});

describe("RedisUsageStore (Upstash REST)", () => {
  const URL = "https://example.upstash.io";
  const TOKEN = "test-token";
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** A successful Upstash pipeline response: one {result} per command. */
  function pipelineOk(results: unknown[]): Response {
    return {
      ok: true,
      status: 200,
      json: async () => results.map((result) => ({ result })),
    } as unknown as Response;
  }

  it("is persistent (shared across instances)", () => {
    expect(new RedisUsageStore(URL, TOKEN).persistent).toBe(true);
  });

  it("reads a site snapshot from the GET pipeline and parses the counts", async () => {
    fetchMock.mockResolvedValueOnce(pipelineOk(["7", "12345"]));
    const store = new RedisUsageStore(URL, TOKEN);
    const site = await store.getSite();

    expect(site.turns).toBe(7);
    expect(site.tokens).toBe(12345);
    // resetAt is the next UTC midnight → exactly divisible by a whole day.
    expect(site.resetAt % DAY_MS).toBe(0);
    expect(site.resetAt).toBeGreaterThan(Date.now());

    const [endpoint, opts] = fetchMock.mock.calls[0];
    expect(endpoint).toBe(`${URL}/pipeline`);
    const body = JSON.parse((opts as RequestInit).body as string);
    expect(body).toEqual([
      ["GET", expect.stringMatching(/^usage:site:turns:\d{4}-\d{2}-\d{2}$/)],
      ["GET", expect.stringMatching(/^usage:site:tokens:\d{4}-\d{2}-\d{2}$/)],
    ]);
  });

  it("treats a missing counter (null) as zero", async () => {
    fetchMock.mockResolvedValueOnce(pipelineOk([null, null]));
    const visitor = await new RedisUsageStore(URL, TOKEN).getVisitor(KEY);
    expect(visitor).toMatchObject({ turns: 0, tokens: 0 });
  });

  it("charge issues INCRBY + EXPIRE for all four counters in one round trip", async () => {
    fetchMock.mockResolvedValueOnce(pipelineOk(Array(8).fill(1)));
    await new RedisUsageStore(URL, TOKEN).charge(KEY, 1, 1500);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const body = JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string);
    const ops = body.map((cmd: unknown[]) => cmd[0]);
    expect(ops).toEqual([
      "INCRBY", "EXPIRE", "INCRBY", "EXPIRE",
      "INCRBY", "EXPIRE", "INCRBY", "EXPIRE",
    ]);
    // The visitor token counter is incremented by the charged amount.
    const visitorTokenIncr = body.find(
      (cmd: (string | number)[]) =>
        cmd[0] === "INCRBY" && String(cmd[1]).startsWith(`usage:v:${KEY}:tokens:`),
    );
    expect(visitorTokenIncr?.[2]).toBe(1500);
  });

  it("fails OPEN on a network error — returns a zero snapshot, does not throw", async () => {
    fetchMock.mockRejectedValueOnce(new Error("ECONNREFUSED"));
    const site = await new RedisUsageStore(URL, TOKEN).getSite();
    expect(site).toMatchObject({ turns: 0, tokens: 0 });
    expect(site.resetAt).toBeGreaterThan(Date.now());
  });

  it("fails OPEN on a non-2xx response", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({}) } as Response);
    const visitor = await new RedisUsageStore(URL, TOKEN).getVisitor(KEY);
    expect(visitor).toMatchObject({ turns: 0, tokens: 0 });
  });

  it("adjustTokens with a zero delta is a no-op (no Redis call)", async () => {
    await new RedisUsageStore(URL, TOKEN).adjustTokens(KEY, 0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("adjustTokens sends a negative INCRBY for a refund", async () => {
    fetchMock.mockResolvedValueOnce(pipelineOk([1, 1]));
    await new RedisUsageStore(URL, TOKEN).adjustTokens(KEY, -800);
    const body = JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string);
    expect(body.every((cmd: unknown[]) => cmd[0] === "INCRBY")).toBe(true);
    expect(body.every((cmd: (string | number)[]) => cmd[2] === -800)).toBe(true);
  });
});

describe("redisCredsFromEnv — tolerate both Upstash and Vercel-KV var names", () => {
  it("returns null when neither pair is set (→ in-memory default)", () => {
    expect(redisCredsFromEnv({})).toBeNull();
  });

  it("reads the Upstash-native names", () => {
    expect(
      redisCredsFromEnv({
        UPSTASH_REDIS_REST_URL: "https://a.upstash.io",
        UPSTASH_REDIS_REST_TOKEN: "tok-a",
      }),
    ).toEqual({ url: "https://a.upstash.io", token: "tok-a" });
  });

  it("falls back to the Vercel-KV names the integration may inject", () => {
    expect(
      redisCredsFromEnv({
        KV_REST_API_URL: "https://b.upstash.io",
        KV_REST_API_TOKEN: "tok-b",
      }),
    ).toEqual({ url: "https://b.upstash.io", token: "tok-b" });
  });

  it("prefers the Upstash-native names when both are present", () => {
    expect(
      redisCredsFromEnv({
        UPSTASH_REDIS_REST_URL: "https://native.upstash.io",
        UPSTASH_REDIS_REST_TOKEN: "native",
        KV_REST_API_URL: "https://kv.upstash.io",
        KV_REST_API_TOKEN: "kv",
      }),
    ).toEqual({ url: "https://native.upstash.io", token: "native" });
  });

  it("returns null if only one half of a pair is set (needs both)", () => {
    expect(redisCredsFromEnv({ UPSTASH_REDIS_REST_URL: "https://x.upstash.io" })).toBeNull();
    expect(redisCredsFromEnv({ KV_REST_API_TOKEN: "tok" })).toBeNull();
  });
});
