/**
 * Reject cross-site requests to state-changing dev routes — defense-in-depth
 * for the dev-open admin path (when ADMIN_TOKEN is unset, isAdminRequest opens
 * in development for any request, so a malicious page in the same browser could
 * otherwise forge a POST). Prefers Sec-Fetch-Site (sent by modern browsers);
 * falls back to comparing the Origin host to the request host.
 */
export function isSameOrigin(req: Request): boolean {
  const site = req.headers.get("sec-fetch-site");
  if (site) return site === "same-origin" || site === "same-site" || site === "none";
  const origin = req.headers.get("origin");
  if (!origin) return true; // no Origin (e.g. a top-level navigation) — let other gates handle it
  try {
    return new URL(origin).host === (req.headers.get("host") ?? "");
  } catch {
    return false;
  }
}
