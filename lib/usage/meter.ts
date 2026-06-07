import { createHash } from "node:crypto";
import { config } from "@/lib/config";
import { getUsageStore, type UsageSnapshot } from "@/lib/usage/store";

/**
 * Single owner-set usage meter (SPEC §usage). Protects the owner's own AI
 * budget: the whole site shares one daily token + turn budget, plus a per-
 * visitor daily turn cap.
 *
 * This module owns the POLICY — estimating a turn's cost, deciding who's exempt
 * (the owner), and which cap a turn would breach. The COUNTING lives behind a
 * UsageStore (lib/usage/store): the zero-database default keeps per-instance
 * rolling windows in memory; setting UPSTASH_REDIS_REST_URL/_TOKEN swaps in a
 * shared Redis store so visitor caps hold across every serverless instance.
 * Either way it's a soft abuse brake, not a billing system.
 */

export type { UsageSnapshot };

/** Hash the raw visitor key so we never store raw cookies/IPs. */
function hashVisitorKey(raw: string): string {
  const salt = process.env.USAGE_SALT ?? "";
  return createHash("sha256").update(salt + raw).digest("hex");
}

/**
 * Estimate the token cost of a turn from its text. A turn is "complex" (and
 * costs more) when it's long or mentions reasoning-heavy intent.
 */
export function estimateTokenCost(text: string): number {
  const complex =
    text.length > 240 ||
    // `analy` is a prefix (analyze/analysis/analytics) so it has no trailing \b.
    /\b(code|debug|compare|architecture|review)\b|\banaly/i.test(text);
  return complex ? config.usage.estimate.complex : config.usage.estimate.simple;
}

export type CheckAndChargeArgs = {
  visitorKey: string;
  ip?: string | null;
  userEmail?: string | null;
  /** Authenticated owner (e.g. admin cookie holder) — bypasses all caps. */
  isOwner?: boolean;
  estimatedTokens: number;
};

export type CheckAndChargeResult = {
  blocked: boolean;
  reason?: string;
  resetAt?: number;
};

function bypassIps(): string[] {
  return (process.env.USAGE_BYPASS_IPS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export type BypassArgs = {
  ip?: string | null;
  isOwner?: boolean;
  userEmail?: string | null;
};

/**
 * Whether a request is exempt from metering: the authenticated owner, a
 * configured bypass IP, or a matching OWNER_EMAIL. Shared by checkAndCharge (so
 * the owner is never charged or blocked) and /api/usage (so the readout can
 * honestly say "you're not being metered"). Env-reading but otherwise pure —
 * unit-tested.
 */
export function isBypassed(args: BypassArgs): boolean {
  if (args.isOwner) return true;
  if (args.ip && bypassIps().includes(args.ip)) return true;
  const owner = process.env.OWNER_EMAIL;
  if (owner && args.userEmail && args.userEmail === owner) return true;
  return false;
}

/** Whether THIS request's turns actually count against the caps. */
export function isMeteredRequest(args: BypassArgs): boolean {
  return config.usage.enabled && !isBypassed(args);
}

/** Which cap (if any) a turn would exceed, given the current window counts. Pure. */
export type CapHit = "site-turns" | "site-tokens" | "visitor-turns" | null;
export function checkCaps(args: {
  siteTurns: number;
  siteTokens: number;
  visitorTurns: number;
  caps: { siteDailyTurns: number; siteDailyTokens: number; perVisitorDailyTurns: number };
  estimatedTokens: number;
}): CapHit {
  const { siteTurns, siteTokens, visitorTurns, caps, estimatedTokens } = args;
  if (siteTurns + 1 > caps.siteDailyTurns) return "site-turns";
  if (siteTokens + estimatedTokens > caps.siteDailyTokens) return "site-tokens";
  if (visitorTurns + 1 > caps.perVisitorDailyTurns) return "visitor-turns";
  return null;
}

/**
 * Check the caps and, if allowed, charge the estimated cost against both the
 * site and per-visitor windows. Bypasses entirely when usage limiting is off,
 * the request comes from a bypass IP, or the user is the owner.
 */
export async function checkAndCharge(
  args: CheckAndChargeArgs,
): Promise<CheckAndChargeResult> {
  const { visitorKey, ip, userEmail, isOwner, estimatedTokens } = args;

  // ── Bypass paths ──────────────────────────────────────────────────────────
  if (!config.usage.enabled) return { blocked: false };
  // NOTE: `ip` comes from x-forwarded-for, which is client-controllable on some
  // hosts. Treat the IP bypass as convenience for trusted networks only, and do
  // NOT ship loopback IPs as a default bypass in .env.example.
  if (isBypassed({ ip, isOwner, userEmail })) return { blocked: false };

  const { caps, limitMessage } = config.usage;
  const store = getUsageStore();
  const hashed = hashVisitorKey(visitorKey);

  // ── Read current counts (one round trip on Redis) ─────────────────────────
  const [site, visitor] = await Promise.all([
    store.getSite(),
    store.getVisitor(hashed),
  ]);

  // ── Enforce caps (check before charging) ─────────────────────────────────
  const hit = checkCaps({
    siteTurns: site.turns,
    siteTokens: site.tokens,
    visitorTurns: visitor.turns,
    caps,
    estimatedTokens,
  });
  if (hit) {
    const resetAt = hit === "visitor-turns" ? visitor.resetAt : site.resetAt;
    return { blocked: true, reason: limitMessage, resetAt };
  }

  // ── Charge ────────────────────────────────────────────────────────────────
  await store.charge(hashed, 1, estimatedTokens);
  return { blocked: false };
}

/** Current site-wide consumption (rolled to the live window). For display. */
export function getSiteUsage(): Promise<UsageSnapshot> {
  return getUsageStore().getSite();
}

/** Current consumption for one visitor key (does NOT create a stored window). */
export function getVisitorUsage(visitorKey: string): Promise<UsageSnapshot> {
  return getUsageStore().getVisitor(hashVisitorKey(visitorKey));
}

/** True when the active store shares counts across instances (Redis), else per-instance. */
export function isUsageStorePersistent(): boolean {
  return getUsageStore().persistent;
}

export type AdjustArgs = {
  visitorKey: string;
  delta: number;
};

/**
 * Reconcile the token buckets after a turn (e.g. add real usage minus the
 * estimate, or refund a failed turn). `delta` may be negative. Token-only —
 * turn counts are not adjusted.
 */
export async function adjust({ visitorKey, delta }: AdjustArgs): Promise<void> {
  if (!config.usage.enabled) return;
  await getUsageStore().adjustTokens(hashVisitorKey(visitorKey), delta);
}
