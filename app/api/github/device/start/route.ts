import { NextResponse } from "next/server";

import { isAdminRequest } from "@/lib/auth/admin";
import {
  GITHUB_DEVICE_SCOPE,
  GITHUB_PENDING_COOKIE_NAME,
  encodeCookiePayload,
  githubClientId,
  githubConnectAvailable,
  type GhPendingPayload,
} from "@/lib/config/github-auth";

export const runtime = "nodejs";

/**
 * Begin the GitHub Device Flow: ask GitHub for a device + user code, stash the
 * device code in a short-lived httpOnly cookie, and hand the user code +
 * verification URL back to the Studio to display. Admin-gated.
 */
export async function POST(req: Request) {
  if (!isAdminRequest(req)) {
    return NextResponse.json({ error: "admin_locked" }, { status: 401 });
  }
  if (!githubConnectAvailable()) {
    return NextResponse.json({ error: "not_configured" }, { status: 400 });
  }

  let data: {
    device_code?: string;
    user_code?: string;
    verification_uri?: string;
    interval?: number;
    expires_in?: number;
  };
  try {
    const res = await fetch("https://github.com/login/device/code", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: githubClientId(), scope: GITHUB_DEVICE_SCOPE }),
      cache: "no-store",
    });
    if (!res.ok) {
      return NextResponse.json({ error: "github_unreachable" }, { status: 502 });
    }
    data = await res.json();
  } catch {
    return NextResponse.json({ error: "github_unreachable" }, { status: 502 });
  }

  if (!data.device_code || !data.user_code || !data.verification_uri) {
    return NextResponse.json({ error: "github_unexpected" }, { status: 502 });
  }

  const interval = Math.max(5, Number(data.interval) || 5);
  const pending: GhPendingPayload = { deviceCode: data.device_code, interval };

  const response = NextResponse.json({
    userCode: data.user_code,
    verificationUri: data.verification_uri,
    interval,
    expiresIn: Number(data.expires_in) || 900,
  });
  response.cookies.set(GITHUB_PENDING_COOKIE_NAME, encodeCookiePayload(pending), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: Number(data.expires_in) || 900,
  });
  return response;
}
