import { NextResponse } from "next/server";
import { cookies } from "next/headers";

import { isSameOrigin } from "@/lib/auth/same-origin";
import { ADMIN_COOKIE_NAME } from "@/lib/auth/admin";

export const runtime = "nodejs";

/** POST /api/admin/logout — clear the admin session cookie. */
export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ error: "bad_origin" }, { status: 403 });
  }
  const jar = await cookies();
  jar.set(ADMIN_COOKIE_NAME, "", { path: "/", maxAge: 0 });
  return NextResponse.json({ ok: true });
}
