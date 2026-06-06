// ─────────────────────────────────────────────────────────────────────────────
// image-caption.ts — caption a corpus image for the LOCAL backend (SERVER-ONLY).
//
// OpenRouter's /embeddings endpoint is TEXT-ONLY (probed: gemini-embedding-2
// rejects multimodal `content` input — "Provided image is not valid"). So an
// image can't be embedded directly on the single OpenRouter key. Instead we
// caption it once with an OpenRouter VISION chat model and embed the CAPTION
// with the existing text embedder — one shared text vector space, no model swap,
// no second re-index.
//
// Degrade-safe: no key → caller skips images entirely. A failure on ONE image
// returns null so the index build skips+warns that image, never aborting.
// ─────────────────────────────────────────────────────────────────────────────
import { generateText } from "ai";

import { MAX_OUTPUT_TOKENS, getChatModel } from "@/lib/ai/openrouter";
import { mimeTypeForPath } from "@/lib/rag/corpus-formats";

/**
 * A vision-capable default. Cheap, fast, multimodal, and almost always reachable
 * on OpenRouter — used only to turn an image into one grounding sentence, so it
 * doesn't need to match the owner's chosen chat brain (which may be text-only).
 */
export const CAPTION_MODEL = "google/gemini-2.5-flash-lite";

/** Keep captions short — they become a single retrieval chunk's grounding text. */
const CAPTION_MAX_TOKENS = Math.min(256, MAX_OUTPUT_TOKENS);

const CAPTION_SYSTEM =
  "You caption images for a personal portfolio's knowledge base. Describe the " +
  "image in 1-3 plain sentences: what it shows, any visible text, names, charts, " +
  "or UI, and what it conveys. Be concrete and factual. No preamble, no markdown.";

/**
 * Caption one image as grounding text the local backend can embed.
 *
 * @param name  Corpus file name (drives the MIME type + gives the caption a title).
 * @param bytes Raw image bytes (PNG/JPEG).
 * @returns A short caption, or `null` on any model/transport failure (skip+warn).
 */
export async function captionImage(name: string, bytes: Buffer): Promise<string | null> {
  const mime = mimeTypeForPath(name);
  const dataUrl = `data:${mime};base64,${bytes.toString("base64")}`;
  try {
    const { text } = await generateText({
      model: getChatModel(CAPTION_MODEL),
      system: CAPTION_SYSTEM,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Caption this image (file name: ${name}).`,
            },
            { type: "image", image: dataUrl },
          ],
        },
      ],
      temperature: 0.2,
      maxOutputTokens: CAPTION_MAX_TOKENS,
      // No openrouterProviderOptions() here on purpose: that injects the owner's
      // model-routing chain (config.models.default + fallbacks), which would
      // override CAPTION_MODEL and could route the image to a text-only chat
      // model. Pinning CAPTION_MODEL directly keeps captioning vision-capable
      // regardless of the owner's chosen brain.
    });
    const caption = (text ?? "").trim();
    return caption.length > 0 ? caption : null;
  } catch (err) {
    console.warn(
      `[rag/image-caption] caption failed for ${name} (skipping):`,
      err instanceof Error ? err.message : String(err),
    );
    return null;
  }
}
