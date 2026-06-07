import { cookies } from "next/headers";

import { config } from "@/lib/config";
import { isAdminRequest } from "@/lib/auth/admin";
import {
  getSiteUsage,
  getVisitorUsage,
  isMeteredRequest,
  isUsageStorePersistent,
  type UsageSnapshot,
} from "@/lib/usage/meter";
import {
  deriveSiteBudget,
  getOpenRouterUsage,
  type OpenRouterUsage,
  type SiteBudget,
} from "@/lib/usage/openrouter";

// Live usage readout for /usage (public) and /admin/usage (owner). The in-app
// meter counts are PER SERVER INSTANCE by default (see lib/usage/meter) — exact
// in dev / single-instance, approximate across serverless lambdas — UNLESS a
// shared Redis store is configured (UPSTASH_REDIS_REST_*), in which case they're
// exact and cross-instance. The owner's REAL spend ($) comes from OpenRouter and
// is admin-gated.
export const runtime = "nodejs";

const VISITOR_COOKIE = "tw_v";

export type UsageResponse = {
  enabled: boolean;
  caps: typeof config.usage.caps;
  site: UsageSnapshot;
  visitor: UsageSnapshot;
  /** Real owner spend — present only for the authenticated owner (has dollars). */
  openrouter: OpenRouterUsage | null;
  /**
   * Public-safe site budget: % of the owner's OpenRouter spend limit used, no
   * dollars. Shown to everyone on the Site-wide tab. Null when the key is
   * uncapped, unset (demo), or OpenRouter is unreachable.
   */
  siteBudget: SiteBudget | null;
  /** True: the in-app site/visitor counts are per serverless instance (approx in prod). */
  perInstance: boolean;
  /**
   * Whether THIS viewer's chats actually count against the caps. False when the
   * viewer is bypassed — the owner, a bypass IP, or (in local dev with no
   * ADMIN_TOKEN) everyone, since admin is open. Lets the UI explain a stuck-at-0
   * personal count instead of looking broken.
   */
  metered: boolean;
};

export async function GET(req: Request): Promise<Response> {
  const site = await getSiteUsage();
  const cookieStore = await cookies();
  const visitorKey = cookieStore.get(VISITOR_COOKIE)?.value;
  const visitor = visitorKey
    ? await getVisitorUsage(visitorKey)
    : { turns: 0, tokens: 0, resetAt: site.resetAt };

  const isOwner = isAdminRequest(req);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;

  // Fetch once (cached ~60s in the lib). The raw figure holds dollars, so it's
  // owner-only; everyone gets the percentage-only siteBudget derived from it.
  const usage = await getOpenRouterUsage();
  const siteBudget = deriveSiteBudget(usage);

  const body: UsageResponse = {
    enabled: config.usage.enabled,
    caps: config.usage.caps,
    site,
    visitor,
    openrouter: isOwner ? usage : null,
    siteBudget,
    perInstance: !isUsageStorePersistent(),
    metered: isMeteredRequest({ ip, isOwner, userEmail: null }),
  };
  return Response.json(body, { headers: { "cache-control": "no-store" } });
}
