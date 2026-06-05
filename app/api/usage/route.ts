import { cookies } from "next/headers";

import { config } from "@/lib/config";
import { isAdminRequest } from "@/lib/auth/admin";
import {
  getSiteUsage,
  getVisitorUsage,
  isMeteredRequest,
  type UsageSnapshot,
} from "@/lib/usage/meter";
import { getOpenRouterUsage, type OpenRouterUsage } from "@/lib/usage/openrouter";

// Live usage readout for /usage (public) and /admin/usage (owner). The in-app
// meter counts are PER SERVER INSTANCE (see lib/usage/meter) — exact in dev /
// single-instance, approximate across serverless lambdas — so we flag that. The
// owner's REAL spend ($) comes from OpenRouter and is admin-gated.
export const runtime = "nodejs";

const VISITOR_COOKIE = "tw_v";

export type UsageResponse = {
  enabled: boolean;
  caps: typeof config.usage.caps;
  site: UsageSnapshot;
  visitor: UsageSnapshot;
  /** Real owner spend — present only for the authenticated owner. */
  openrouter: OpenRouterUsage | null;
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
  const site = getSiteUsage();
  const cookieStore = await cookies();
  const visitorKey = cookieStore.get(VISITOR_COOKIE)?.value;
  const visitor = visitorKey
    ? getVisitorUsage(visitorKey)
    : { turns: 0, tokens: 0, resetAt: site.resetAt };

  const isOwner = isAdminRequest(req);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;

  // Real $ spend is owner-only (financial data, and needs the OpenRouter key).
  const openrouter = isOwner ? await getOpenRouterUsage() : null;

  const body: UsageResponse = {
    enabled: config.usage.enabled,
    caps: config.usage.caps,
    site,
    visitor,
    openrouter,
    perInstance: true,
    metered: isMeteredRequest({ ip, isOwner, userEmail: null }),
  };
  return Response.json(body, { headers: { "cache-control": "no-store" } });
}
