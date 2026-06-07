/**
 * Usage store — the persistence seam behind the meter (lib/usage/meter.ts).
 *
 * The meter does the *policy* (estimate cost, check caps, bypass the owner); the
 * store does the *counting*. Two adapters implement one interface:
 *
 *   - InMemoryUsageStore  the zero-database default. Module-level rolling 24h
 *                         windows, PER SERVER INSTANCE — resets on cold start,
 *                         not shared across regions. A soft abuse brake.
 *   - RedisUsageStore     opt-in. Upstash Redis over its REST API (plain fetch,
 *                         no new dependency). Day-bucketed counters shared across
 *                         every instance/region, so visitor caps actually hold on
 *                         a multi-lambda serverless deploy.
 *
 * Selection is env-driven (getUsageStore): set UPSTASH_REDIS_REST_URL +
 * UPSTASH_REDIS_REST_TOKEN and counts persist; leave them unset and it degrades
 * to in-memory. Never throws on a Redis outage — it fails open (returns zero /
 * swallows writes) so a metering hiccup can never take chat down.
 *
 * The store deals only in ALREADY-HASHED visitor keys; salting/hashing stays in
 * the meter so the raw cookie/IP never reaches here.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** A consumption readout for one bucket (site-wide or a single visitor). */
export type UsageSnapshot = { turns: number; tokens: number; resetAt: number };

export interface UsageStore {
  /** True when counts are shared across instances (Redis), false for in-memory. */
  readonly persistent: boolean;
  /** Site-wide consumption in the live window. */
  getSite(): Promise<UsageSnapshot>;
  /** One visitor's consumption (must not create a stored bucket on read). */
  getVisitor(hashedKey: string): Promise<UsageSnapshot>;
  /** Add a charged turn to both the site bucket and the visitor bucket. */
  charge(hashedKey: string, turns: number, tokens: number): Promise<void>;
  /**
   * Reconcile token counts after a turn (real-minus-estimate, or a refund).
   * `delta` may be negative. Token-only — turn counts are never adjusted.
   */
  adjustTokens(hashedKey: string, delta: number): Promise<void>;
}

// ─── In-memory (default) ──────────────────────────────────────────────────────

type Window = { windowStart: number; tokens: number; turns: number };

function freshWindow(now: number): Window {
  return { windowStart: now, tokens: 0, turns: 0 };
}

/** Roll the window forward if the 24h period has elapsed (idempotent within a day). */
function rolled(w: Window, now: number): Window {
  if (now - w.windowStart >= DAY_MS) return freshWindow(now);
  return w;
}

function snapshot(w: Window): UsageSnapshot {
  return { turns: w.turns, tokens: w.tokens, resetAt: w.windowStart + DAY_MS };
}

/**
 * The original behavior, preserved verbatim: a single site-wide rolling window
 * plus a per-visitor map of rolling windows, all in process memory.
 */
export class InMemoryUsageStore implements UsageStore {
  readonly persistent = false;
  private siteWindow: Window = freshWindow(Date.now());
  private readonly visitorWindows = new Map<string, Window>();

  async getSite(): Promise<UsageSnapshot> {
    this.siteWindow = rolled(this.siteWindow, Date.now());
    return snapshot(this.siteWindow);
  }

  async getVisitor(hashedKey: string): Promise<UsageSnapshot> {
    const now = Date.now();
    const w = rolled(this.visitorWindows.get(hashedKey) ?? freshWindow(now), now);
    return snapshot(w);
  }

  async charge(hashedKey: string, turns: number, tokens: number): Promise<void> {
    const now = Date.now();
    this.siteWindow = rolled(this.siteWindow, now);
    this.siteWindow.turns += turns;
    this.siteWindow.tokens += tokens;

    const visitor = rolled(this.visitorWindows.get(hashedKey) ?? freshWindow(now), now);
    visitor.turns += turns;
    visitor.tokens += tokens;
    this.visitorWindows.set(hashedKey, visitor);
  }

  async adjustTokens(hashedKey: string, delta: number): Promise<void> {
    const now = Date.now();
    this.siteWindow = rolled(this.siteWindow, now);
    this.siteWindow.tokens = Math.max(0, this.siteWindow.tokens + delta);

    const existing = this.visitorWindows.get(hashedKey);
    if (existing) {
      const visitor = rolled(existing, now);
      visitor.tokens = Math.max(0, visitor.tokens + delta);
      this.visitorWindows.set(hashedKey, visitor);
    }
  }
}

// ─── Redis (Upstash REST) ─────────────────────────────────────────────────────

/** Seconds a daily counter lives before self-cleaning — a little over a day. */
const REDIS_TTL_SECONDS = 25 * 60 * 60;

/** UTC day key, e.g. "2026-06-07", so every instance/region agrees on the bucket. */
function utcDay(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

/** Next UTC midnight in epoch ms — when the day bucket resets. */
function nextUtcMidnight(now: number): number {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
}

type PipelineResult = Array<{ result?: unknown; error?: string }>;

/**
 * Upstash Redis over its REST API. Counters are day-bucketed UTC keys with a
 * ~25h TTL, so they're shared across every serverless instance and self-expire
 * — no cleanup job, no schema. Every method fails open: on any network/Redis
 * error it returns a zero snapshot or silently drops the write, so metering can
 * never crash a chat turn.
 */
export class RedisUsageStore implements UsageStore {
  readonly persistent = true;
  constructor(
    private readonly url: string,
    private readonly token: string,
  ) {}

  private siteKeys(day: string): { turns: string; tokens: string } {
    return { turns: `usage:site:turns:${day}`, tokens: `usage:site:tokens:${day}` };
  }
  private visitorKeys(hashedKey: string, day: string): { turns: string; tokens: string } {
    return {
      turns: `usage:v:${hashedKey}:turns:${day}`,
      tokens: `usage:v:${hashedKey}:tokens:${day}`,
    };
  }

  /** POST a command pipeline to Upstash; returns null on any failure (fail open). */
  private async pipeline(commands: Array<Array<string | number>>): Promise<PipelineResult | null> {
    try {
      const res = await fetch(`${this.url}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(commands),
        cache: "no-store",
      });
      if (!res.ok) {
        console.warn(`[usage] Upstash pipeline HTTP ${res.status}; falling back to no-op.`);
        return null;
      }
      return (await res.json()) as PipelineResult;
    } catch (err) {
      console.warn("[usage] Upstash unreachable; metering degraded to no-op.", err);
      return null;
    }
  }

  private async readPair(turnsKey: string, tokensKey: string, resetAt: number): Promise<UsageSnapshot> {
    const out = await this.pipeline([
      ["GET", turnsKey],
      ["GET", tokensKey],
    ]);
    if (!out) return { turns: 0, tokens: 0, resetAt };
    const num = (v: unknown): number => {
      const n = Number(v);
      return Number.isFinite(n) ? n : 0;
    };
    return { turns: num(out[0]?.result), tokens: num(out[1]?.result), resetAt };
  }

  async getSite(): Promise<UsageSnapshot> {
    const now = Date.now();
    const { turns, tokens } = this.siteKeys(utcDay(now));
    return this.readPair(turns, tokens, nextUtcMidnight(now));
  }

  async getVisitor(hashedKey: string): Promise<UsageSnapshot> {
    const now = Date.now();
    const { turns, tokens } = this.visitorKeys(hashedKey, utcDay(now));
    return this.readPair(turns, tokens, nextUtcMidnight(now));
  }

  async charge(hashedKey: string, turns: number, tokens: number): Promise<void> {
    const day = utcDay(Date.now());
    const site = this.siteKeys(day);
    const visitor = this.visitorKeys(hashedKey, day);
    // INCRBY then EXPIRE each counter so a never-touched bucket can't outlive the
    // window. One round trip; best-effort (the result is ignored).
    await this.pipeline([
      ["INCRBY", site.turns, turns],
      ["EXPIRE", site.turns, REDIS_TTL_SECONDS],
      ["INCRBY", site.tokens, tokens],
      ["EXPIRE", site.tokens, REDIS_TTL_SECONDS],
      ["INCRBY", visitor.turns, turns],
      ["EXPIRE", visitor.turns, REDIS_TTL_SECONDS],
      ["INCRBY", visitor.tokens, tokens],
      ["EXPIRE", visitor.tokens, REDIS_TTL_SECONDS],
    ]);
  }

  async adjustTokens(hashedKey: string, delta: number): Promise<void> {
    if (delta === 0) return;
    const day = utcDay(Date.now());
    const site = this.siteKeys(day);
    const visitor = this.visitorKeys(hashedKey, day);
    // INCRBY handles negative deltas (refunds). Every adjust is preceded by a
    // charge that added at least this token estimate to the same day bucket, so
    // the counter can't be driven below zero in the real flow. TTL was set by
    // charge — INCRBY preserves it, so no EXPIRE needed here.
    await this.pipeline([
      ["INCRBY", site.tokens, delta],
      ["INCRBY", visitor.tokens, delta],
    ]);
  }
}

// ─── Selection ────────────────────────────────────────────────────────────────

/**
 * Upstash REST credentials from the environment, or null. Tolerates BOTH the
 * Upstash-native names (UPSTASH_REDIS_REST_URL/_TOKEN) and the Vercel-KV-style
 * names (KV_REST_API_URL/_TOKEN) that Vercel's Upstash marketplace integration
 * injects — same REST endpoint either way — so connecting the integration just
 * works regardless of which pair lands in the env. Pure (env in, creds out).
 */
export function redisCredsFromEnv(
  env: Record<string, string | undefined> = process.env,
): { url: string; token: string } | null {
  const url = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN;
  return url && token ? { url, token } : null;
}

let cached: UsageStore | null = null;

/**
 * The active usage store: Redis when Upstash REST creds are present (see
 * redisCredsFromEnv), otherwise the in-memory default. Memoized for the process
 * so the in-memory windows persist across requests.
 */
export function getUsageStore(): UsageStore {
  if (cached) return cached;
  const creds = redisCredsFromEnv();
  cached = creds ? new RedisUsageStore(creds.url, creds.token) : new InMemoryUsageStore();
  return cached;
}
