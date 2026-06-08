import { NextResponse } from "next/server";

import { isAdminRequest } from "@/lib/auth/admin";
import {
  GITHUB_COOKIE_NAME,
  GITHUB_PENDING_COOKIE_NAME,
  encodeCookiePayload,
  githubClientId,
  githubConnectAvailable,
  inferredRepoTarget,
  readGhPending,
  type GhCookiePayload,
} from "@/lib/config/github-auth";

export const runtime = "nodejs";

/** Clear the pending cookie on a terminal outcome. */
function clearPending(res: NextResponse): void {
  res.cookies.set(GITHUB_PENDING_COOKIE_NAME, "", { path: "/", maxAge: 0 });
}

/**
 * Poll GitHub for the device-flow result. The Studio calls this on an interval
 * after start(). Returns `pending` until the user authorizes, `connected` once a
 * token is issued (stored in the httpOnly tw_gh cookie), or `error`. Admin-gated.
 */
export async function POST(req: Request) {
  if (!isAdminRequest(req)) {
    return NextResponse.json({ error: "admin_locked" }, { status: 401 });
  }
  if (!githubConnectAvailable()) {
    return NextResponse.json({ status: "error", error: "not_configured" }, { status: 400 });
  }

  const pending = readGhPending(req.headers.get("cookie"));
  if (!pending) {
    return NextResponse.json({ status: "error", error: "no_pending" }, { status: 400 });
  }

  let body: { access_token?: string; error?: string; interval?: number };
  try {
    const res = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: githubClientId(),
        device_code: pending.deviceCode,
        grant_type: "urn:ietf:params:oauth:grant-type:device_code",
      }),
      cache: "no-store",
    });
    body = await res.json();
  } catch {
    return NextResponse.json({ status: "pending" });
  }

  // Still waiting on the user (or GitHub asked us to back off).
  if (body.error === "authorization_pending" || body.error === "slow_down") {
    return NextResponse.json({
      status: "pending",
      ...(body.interval ? { interval: Math.max(5, body.interval) } : {}),
    });
  }

  // Terminal failures — stop the client polling.
  if (body.error || !body.access_token) {
    const res = NextResponse.json({ status: "error", error: body.error ?? "no_token" });
    clearPending(res);
    return res;
  }

  // Success — resolve the connected login + commit target, store the token.
  const token = body.access_token;
  let login: string | undefined;
  try {
    const userRes = await fetch("https://api.github.com/user", {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
      cache: "no-store",
    });
    if (userRes.ok) login = ((await userRes.json()) as { login?: string }).login;
  } catch {
    /* login is cosmetic — proceed without it */
  }

  const { owner, repo } = inferredRepoTarget();
  const payload: GhCookiePayload = { token, login, owner, repo };

  const res = NextResponse.json({ status: "connected", login, owner, repo });
  res.cookies.set(GITHUB_COOKIE_NAME, encodeCookiePayload(payload), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 180, // ~6 months; re-auth if cleared or revoked
  });
  clearPending(res);
  return res;
}
