import { NextResponse } from "next/server";

import { isAdminRequest } from "@/lib/auth/admin";
import { GITHUB_COOKIE_NAME, GITHUB_PENDING_COOKIE_NAME } from "@/lib/config/github-auth";

export const runtime = "nodejs";

/**
 * Forget the connected GitHub token (clears the tw_gh cookie). The Studio falls
 * back to local/env behavior. We do NOT revoke the token on GitHub's side — the
 * owner can do that from github.com/settings/applications. Admin-gated.
 */
export async function POST(req: Request) {
  if (!isAdminRequest(req)) {
    return NextResponse.json({ error: "admin_locked" }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(GITHUB_COOKIE_NAME, "", { path: "/", maxAge: 0 });
  res.cookies.set(GITHUB_PENDING_COOKIE_NAME, "", { path: "/", maxAge: 0 });
  return res;
}
