import { NextResponse } from "next/server";
import { cookies } from "next/headers";

import { isSameOrigin } from "@/lib/auth/same-origin";
import {
  ADMIN_COOKIE_NAME,
  adminTokenConfigured,
  adminTokenValue,
  verifyAdminPassword,
} from "@/lib/auth/admin";

// Reads env + sets a cookie — server-only.
export const runtime = "nodejs";

/** Small fixed delay on a failed attempt to slow brute force. The token is a
 *  long random secret + constant-time compared, so this is belt-and-suspenders. */
const FAIL_DELAY_MS = 400;

/**
 * POST /api/admin/login — exchange the admin password (ADMIN_TOKEN) for the
 * `tw_admin` session cookie (httpOnly, SameSite=Lax, Secure in prod). The whole
 * auth model is one shared secret in env + this cookie — no database.
 */
export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ error: "bad_origin" }, { status: 403 });
  }
  if (!adminTokenConfigured()) {
    return NextResponse.json(
      { error: "no_token", message: "ADMIN_TOKEN is not set on the server." },
      { status: 400 },
    );
  }

  let body: { password?: string };
  try {
    body = (await req.json()) as { password?: string };
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const password = typeof body.password === "string" ? body.password : "";
  if (!verifyAdminPassword(password)) {
    await new Promise((r) => setTimeout(r, FAIL_DELAY_MS));
    return NextResponse.json({ error: "invalid", message: "Incorrect password." }, { status: 401 });
  }

  const jar = await cookies();
  jar.set(ADMIN_COOKIE_NAME, adminTokenValue() ?? "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });

  return NextResponse.json({ ok: true });
}
