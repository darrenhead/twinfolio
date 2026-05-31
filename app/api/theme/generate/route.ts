import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { generateObject } from "ai";
import { z } from "zod";

import { isAdminRequest } from "@/lib/auth/admin";
import { config } from "@/lib/config";
import { autoFixToAA } from "@/lib/theme/a11y";
import {
  themeMetaSchema,
  themePayloadSchema,
  themeTokensSchema,
  type ThemePayload,
} from "@/lib/theme/schema";

// Uses the OpenRouter provider + reads process.env — server-only.
export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Best-effort vibe → theme generator.
 *
 * Demo-safe contract (SPEC §4): with NO `OPENROUTER_API_KEY` this returns a
 * 503 `{ error: "demo" }` so the client silently falls back to manual editing.
 * With a key, it asks the model for a complete light+dark token set, validates
 * it, and runs the same WCAG auto-fixer the panel uses so a slightly-off
 * generation still lands accessible. Any failure degrades to a JSON error —
 * never throws to the client.
 */

const SYSTEM_PROMPT = `You are an expert generator of shadcn / Tailwind v4 design themes. Produce a complete theme matching the user's vibe.

HARD RULES:
1. Emit BOTH a "light" and a "dark" token set. Never one without the other.
2. Every color value MUST be a valid CSS oklch string: "oklch(L C H)" or "oklch(L C H / A%)". No hex/hsl/rgb. L is 0–1, C is 0–0.4, H is 0–360.
3. Light: background L ≥ 0.96, foreground L ≤ 0.25. Dark: background L ≤ 0.18, foreground L ≥ 0.92.
4. Every "*-foreground" token must readably contrast its surface (aim WCAG AA, ≥ 4.5:1 for text). Watch muted-foreground on muted especially.
5. input, ring and the sidebar equivalents must clear ~3:1 against their background.
6. chart-1..5 share a coherent hue family (~30–60° offsets).
7. sidebar* tokens are subtly distinct from the base surface — never identical to background.
8. theme.radius is a rem length (e.g. "0.5rem"); theme.shadow is one of none|soft|default|bold|brutal; fonts are CSS font-stack strings; letter-spacing is an em value (default "0em").`;

// Reuse the canonical schemas so the generation target can't drift from the
// payload shape the rest of the studio expects.
const generationSchema = z.object({
  light: themeTokensSchema,
  dark: themeTokensSchema,
  theme: themeMetaSchema,
});

type GenerateBody = { vibe?: string; currentPayload?: ThemePayload };

export async function POST(req: Request) {
  // Admin-only: this spends the owner's OpenRouter budget. Gating it closes an
  // anonymous cost-abuse / prompt-injection vector.
  if (!isAdminRequest(req)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "demo" }, { status: 503 });
  }

  let body: GenerateBody;
  try {
    body = (await req.json()) as GenerateBody;
  } catch {
    return Response.json({ error: "invalid JSON body" }, { status: 400 });
  }

  const vibe = (body.vibe ?? "").trim();
  if (!vibe) {
    return Response.json({ error: "missing vibe" }, { status: 400 });
  }

  try {
    const openrouter = createOpenRouter({ apiKey });
    const model = openrouter(config.models.default);

    const { object } = await generateObject({
      model,
      schema: generationSchema,
      system: SYSTEM_PROMPT,
      prompt: `Vibe: ${vibe}\n\nGenerate the full theme now.`,
    });

    // Final validation through the canonical payload schema, then auto-fix to
    // AA so brand identity (hue/chroma) survives while contrast is guaranteed.
    const parsed = themePayloadSchema.safeParse(object);
    if (!parsed.success) {
      return Response.json({ error: "model produced an invalid theme" }, { status: 502 });
    }
    const { payload } = autoFixToAA(parsed.data);

    return Response.json({ payload });
  } catch (err) {
    console.error("[api/theme/generate] generation failed", err);
    return Response.json({ error: "generation failed" }, { status: 502 });
  }
}
