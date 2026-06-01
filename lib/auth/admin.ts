/**
 * Admin gate — dependency-light, never throws.
 *
 * Policy (secure by default):
 *   - If ADMIN_TOKEN is set  -> the gate is AUTHORITATIVE in every environment:
 *     allow only when the request carries a `tw_admin` cookie whose value
 *     matches ADMIN_TOKEN (constant-time compare). This holds even in dev, so a
 *     configured token behaves identically locally and in production.
 *   - If ADMIN_TOKEN is unset -> open ONLY in explicit local development
 *     (NODE_ENV === "development", which `next dev` sets). Any other environment
 *     (production, or NODE_ENV unset on a self-hosted box) DENIES — so a
 *     misconfigured deploy fails closed, not open.
 *
 * Self-hosters MUST set ADMIN_TOKEN to use the Studio on a deployed site.
 */

import { createHash, timingSafeEqual } from "node:crypto";

const ADMIN_COOKIE = "tw_admin";

/** Parse a single cookie value out of a raw `Cookie:` header string. */
function readCookie(cookieHeader: string | null | undefined, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    if (key === name) return decodeURIComponent(part.slice(eq + 1).trim());
  }
  return undefined;
}

/** Constant-time secret comparison (hash both sides to fixed length first). */
function secretMatches(provided: string | null | undefined): boolean {
  const token = process.env.ADMIN_TOKEN;
  if (!token || provided == null) return false;
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(token).digest();
  return timingSafeEqual(a, b);
}

function devOpen(): boolean {
  return process.env.NODE_ENV === "development";
}

/**
 * Returns true if the caller may use the /admin Studio. Pass the incoming
 * `Request` in route handlers so the `tw_admin` cookie can be read.
 */
export function isAdminRequest(req?: Request): boolean {
  if (process.env.ADMIN_TOKEN) {
    return secretMatches(readCookie(req?.headers.get("cookie"), ADMIN_COOKIE));
  }
  return devOpen();
}

/**
 * Server-Component-friendly variant: pass the resolved cookie value directly
 * (e.g. from next/headers `cookies()`).
 */
export function isAdminCookie(cookieValue: string | undefined | null): boolean {
  if (process.env.ADMIN_TOKEN) return secretMatches(cookieValue);
  return devOpen();
}

/** True if `password` matches ADMIN_TOKEN (constant-time). Used by the login
 *  route to set the session cookie. */
export function verifyAdminPassword(password: string | null | undefined): boolean {
  return secretMatches(password);
}

/** Whether an admin password (ADMIN_TOKEN) is configured at all. */
export function adminTokenConfigured(): boolean {
  return Boolean(process.env.ADMIN_TOKEN);
}

/** The canonical token value to store in the session cookie after a login. */
export function adminTokenValue(): string | undefined {
  return process.env.ADMIN_TOKEN;
}

/** Message shown in the UI when the admin is locked. */
export const adminGateMessage =
  "Admin is locked. The Studio is open automatically in local development (npm run dev). " +
  "To unlock it on a deployed site, set the ADMIN_TOKEN environment variable to a long random " +
  "value, then visit this site with a `tw_admin` cookie whose value matches that token.";

export const ADMIN_COOKIE_NAME = ADMIN_COOKIE;
