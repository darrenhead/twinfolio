import { isAdminRequest } from "@/lib/auth/admin";
import { getConfigStore, storePublishes } from "@/lib/config/get-store";
import { githubAuthFromCookie } from "@/lib/config/github-auth";
import { generateThemeCss, parseThemeCss } from "@/lib/theme/css-generator";
import { themePayloadSchema } from "@/lib/theme/schema";
import { DEFAULT_PRESET } from "@/lib/theme/presets";

// Touches the filesystem / GitHub via the ConfigStore (module D).
export const runtime = "nodejs";

/**
 * GET the live theme as a ThemePayload (parsed from app/theme.css). The Theme
 * Studio hydrates from this on mount so an Apply & Save never clobbers the
 * current theme with a default preset. Admin-gated.
 */
export async function GET(req: Request) {
  if (!isAdminRequest(req)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    const auth = githubAuthFromCookie(req.headers.get("cookie"));
    const store = getConfigStore(auth);
    const css = await store.readThemeCss();
    const payload = parseThemeCss(css) ?? DEFAULT_PRESET.payload;
    return Response.json({ payload, publishes: storePublishes(auth) });
  } catch (err) {
    console.error("[api/theme] readThemeCss failed", err);
    return Response.json({ payload: DEFAULT_PRESET.payload });
  }
}

/**
 * POST a {@link ThemePayload}; on success write ONLY the `:root` + `.dark`
 * token blocks to `app/theme.css` through the active ConfigStore. Admin-gated
 * (ADMIN_TOKEN + tw_admin cookie in prod; open in local dev). Degrades to clear
 * JSON errors — never throws to the client.
 */
export async function POST(req: Request) {
  if (!isAdminRequest(req)) {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, error: "invalid JSON body" }, { status: 400 });
  }

  const parsed = themePayloadSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { ok: false, error: "invalid theme payload", issue: parsed.error.issues[0]?.message },
      { status: 400 },
    );
  }

  try {
    const auth = githubAuthFromCookie(req.headers.get("cookie"));
    const store = getConfigStore(auth);
    await store.writeThemeCss(generateThemeCss(parsed.data));
    return Response.json({ ok: true });
  } catch (err) {
    console.error("[api/theme] writeThemeCss failed", err);
    return Response.json({ ok: false, error: "failed to write theme" }, { status: 500 });
  }
}
