import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/auth/admin";
import { twinfolioConfigSchema } from "@/lib/config/schema";
import { getConfigStore, storePublishes } from "@/lib/config/get-store";
import { githubAuthFromCookie } from "@/lib/config/github-auth";

export const runtime = "nodejs";

/** GET /api/config — current config (admin-gated). */
export async function GET(req: Request) {
  if (!isAdminRequest(req)) {
    return NextResponse.json({ error: "admin_locked" }, { status: 401 });
  }
  try {
    const auth = githubAuthFromCookie(req.headers.get("cookie"));
    const store = getConfigStore(auth);
    const config = await store.readConfig();
    return NextResponse.json({ config, store: store.label, publishes: storePublishes(auth) });
  } catch (err) {
    return NextResponse.json(
      { error: "read_failed", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}

/** PUT /api/config — validate + persist the full config (admin-gated). */
export async function PUT(req: Request) {
  if (!isAdminRequest(req)) {
    return NextResponse.json({ error: "admin_locked" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = twinfolioConfigSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_failed", issues: parsed.error.issues },
      { status: 422 },
    );
  }

  try {
    const auth = githubAuthFromCookie(req.headers.get("cookie"));
    const store = getConfigStore(auth);
    await store.writeConfig(parsed.data);
    return NextResponse.json({ ok: true, store: store.label });
  } catch (err) {
    return NextResponse.json(
      { error: "write_failed", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
