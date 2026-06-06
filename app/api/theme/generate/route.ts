import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { generateObject } from "ai";
import { z } from "zod";

import { isAdminRequest } from "@/lib/auth/admin";
import { config } from "@/lib/config";
import { MAX_OUTPUT_TOKENS, openrouterProviderOptions } from "@/lib/ai/openrouter";
import { autoFixToAA } from "@/lib/theme/a11y";
import { fetchUrlThemeSignal } from "@/lib/theme/fetch-url-signal";
import {
  themeMetaSchema,
  themePayloadSchema,
  themeTokensSchema,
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

// The image path needs a multimodal model; config.models.default may be
// text-only/free. Pin a known vision model, routed through OpenRouter so it
// stays on the owner's single key + billing meter.
const VISION_MODEL = "google/gemini-2.5-flash";
const MAX_IMAGE_CHARS = 7_000_000; // ~5MB raw after base64; reject larger.

const IMAGE_SYSTEM_PROMPT =
  SYSTEM_PROMPT +
  `\n\nYou are given a screenshot. Sample its dominant brand color, background tone, accent, and overall mood (density, contrast, warmth) and produce a theme that FEELS like that image — not a literal pixel copy.`;

const URL_SYSTEM_PROMPT =
  SYSTEM_PROMPT +
  `\n\nInfer the brand's palette and personality from the signals and copy below. If an explicit theme-color or brand CSS variable is present, honor its hue.`;

// One endpoint, three input shapes. `mode` is optional for back-compat: a bare
// `{ vibe }` is still treated as a vibe generation.
type GenerateBody =
  | { mode?: "vibe"; vibe?: string }
  | { mode: "image"; image?: string; vibe?: string }
  | { mode: "url"; url?: string; vibe?: string };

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

  const mode = body.mode ?? "vibe";
  const steer = (body.vibe ?? "").trim();
  const openrouter = createOpenRouter({ apiKey });

  try {
    let object: unknown;

    if (mode === "image") {
      // (2) Screenshot → vision model samples palette + mood.
      const image = (body as { image?: string }).image ?? "";
      if (!image.startsWith("data:image/")) {
        return Response.json({ error: "invalid_image" }, { status: 400 });
      }
      if (image.length > MAX_IMAGE_CHARS) {
        return Response.json({ error: "image_too_large" }, { status: 413 });
      }
      try {
        ({ object } = await generateObject({
          model: openrouter(VISION_MODEL),
          schema: generationSchema,
          system: IMAGE_SYSTEM_PROMPT,
          maxOutputTokens: MAX_OUTPUT_TOKENS,
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text:
                    "Derive a complete light + dark theme from this screenshot. " +
                    "Translate its palette and mood into oklch tokens." +
                    (steer ? ` Extra steer: ${steer}.` : ""),
                },
                { type: "image", image },
              ],
            },
          ],
        }));
      } catch (visionErr) {
        console.error("[api/theme/generate] vision failed", visionErr);
        return Response.json({ error: "vision_unavailable" }, { status: 502 });
      }
    } else if (mode === "url") {
      // (3) URL → fetch + extract brand signals, then text-generate.
      const url = (body as { url?: string }).url ?? "";
      const signal = await fetchUrlThemeSignal(url);
      if (!signal.ok) {
        return Response.json({ error: signal.error, message: signal.message }, { status: signal.status });
      }
      ({ object } = await generateObject({
        model: openrouter(config.models.default),
        schema: generationSchema,
        system: URL_SYSTEM_PROMPT,
        maxOutputTokens: MAX_OUTPUT_TOKENS,
        providerOptions: openrouterProviderOptions(),
        prompt:
          `Site: ${signal.title} (${signal.url})\n` +
          `BRAND SIGNALS:\n${signal.signals}\n\n` +
          `PAGE TEXT (truncated):\n${signal.text.slice(0, 4000)}\n\n` +
          (steer ? `Extra steer: ${steer}\n\n` : "") +
          `Infer this brand's visual identity and generate the full theme now.`,
      }));
    } else {
      // (1) Text vibe — unchanged behavior.
      if (!steer) {
        return Response.json({ error: "missing vibe" }, { status: 400 });
      }
      ({ object } = await generateObject({
        model: openrouter(config.models.default),
        schema: generationSchema,
        system: SYSTEM_PROMPT,
        maxOutputTokens: MAX_OUTPUT_TOKENS,
        providerOptions: openrouterProviderOptions(),
        prompt: `Vibe: ${steer}\n\nGenerate the full theme now.`,
      }));
    }

    // Shared exit: validate through the canonical payload schema, then auto-fix
    // to AA so brand identity (hue/chroma) survives while contrast is guaranteed.
    const parsed = themePayloadSchema.safeParse(object);
    if (!parsed.success) {
      return Response.json({ error: "model produced an invalid theme" }, { status: 502 });
    }
    const { payload } = autoFixToAA(parsed.data);

    return Response.json({ payload });
  } catch (err) {
    console.error("[api/theme/generate] generation failed", err);
    return Response.json(
      { error: "generation failed", message: err instanceof Error ? err.message : String(err) },
      { status: 502 },
    );
  }
}
