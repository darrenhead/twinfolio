import { createHash } from "node:crypto";
import { config } from "@/lib/config";

/**
 * Single owner-set usage meter (SPEC §usage). Protects the owner's own AI
 * budget: the whole site shares one daily token + turn budget, plus a per-
 * visitor daily turn cap, on a 24h rolling window.
 *
 * NOTE: state lives in module-level Maps and is therefore PER SERVER INSTANCE
 * (per serverless lambda / per process). It resets on cold start and is not
 * shared across regions. This is intentional for the zero-database OSS default
 * — it's a soft abuse brake, not a billing system. A hosted SaaS would swap in
 * a shared store (e.g. Redis) behind the same API.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

type Window = {
  /** Epoch ms when this rolling window started. */
  windowStart: number;
  tokens: number;
  turns: number;
};

/** Site-wide budget (one bucket for everyone). */
let siteWindow: Window = { windowStart: Date.now(), tokens: 0, turns: 0 };

/** Per-visitor turn counts, keyed by hashed visitor key. */
const visitorWindows = new Map<string, Window>();

function freshWindow(now: number): Window {
  return { windowStart: now, tokens: 0, turns: 0 };
}

/** Roll the window forward if the 24h period has elapsed. */
function rolled(w: Window, now: number): Window {
  if (now - w.windowStart >= DAY_MS) return freshWindow(now);
  return w;
}

/** When the given window resets (epoch ms). */
function resetAt(w: Window): number {
  return w.windowStart + DAY_MS;
}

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

  const now = Date.now();
  const { caps, limitMessage } = config.usage;

  // ── Roll windows ──────────────────────────────────────────────────────────
  siteWindow = rolled(siteWindow, now);
  const hashed = hashVisitorKey(visitorKey);
  const visitor = rolled(
    visitorWindows.get(hashed) ?? freshWindow(now),
    now,
  );

  // ── Enforce caps (check before charging) ─────────────────────────────────
  const hit = checkCaps({
    siteTurns: siteWindow.turns,
    siteTokens: siteWindow.tokens,
    visitorTurns: visitor.turns,
    caps,
    estimatedTokens,
  });
  if (hit) {
    const hitWindow = hit === "visitor-turns" ? visitor : siteWindow;
    return { blocked: true, reason: limitMessage, resetAt: resetAt(hitWindow) };
  }

  // ── Charge ────────────────────────────────────────────────────────────────
  siteWindow.turns += 1;
  siteWindow.tokens += estimatedTokens;
  visitor.turns += 1;
  visitor.tokens += estimatedTokens;
  visitorWindows.set(hashed, visitor);

  return { blocked: false };
}

export type UsageSnapshot = { turns: number; tokens: number; resetAt: number };

/** Current site-wide consumption (rolled to the live window). For display. */
export function getSiteUsage(): UsageSnapshot {
  const now = Date.now();
  siteWindow = rolled(siteWindow, now);
  return { turns: siteWindow.turns, tokens: siteWindow.tokens, resetAt: resetAt(siteWindow) };
}

/** Current consumption for one visitor key (does NOT create a stored window). */
export function getVisitorUsage(visitorKey: string): UsageSnapshot {
  const now = Date.now();
  const w = rolled(visitorWindows.get(hashVisitorKey(visitorKey)) ?? freshWindow(now), now);
  return { turns: w.turns, tokens: w.tokens, resetAt: resetAt(w) };
}

export type AdjustArgs = {
  visitorKey: string;
  delta: number;
};

/**
 * Reconcile the site token bucket after a turn (e.g. add real usage minus the
 * estimate, or refund a failed turn). `delta` may be negative. Token-only —
 * turn counts are not adjusted.
 */
export function adjust({ visitorKey, delta }: AdjustArgs): void {
  if (!config.usage.enabled) return;
  const now = Date.now();
  siteWindow = rolled(siteWindow, now);
  siteWindow.tokens = Math.max(0, siteWindow.tokens + delta);

  const hashed = hashVisitorKey(visitorKey);
  const visitor = visitorWindows.get(hashed);
  if (visitor) {
    const rolledVisitor = rolled(visitor, now);
    rolledVisitor.tokens = Math.max(0, rolledVisitor.tokens + delta);
    visitorWindows.set(hashed, rolledVisitor);
  }
}
