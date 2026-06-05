import type { MetadataRoute } from "next";

import { resolveIconSource } from "@/lib/brand";
import { config } from "@/lib/config";

export const runtime = "nodejs";

/** Mime type from a data URL (e.g. "data:image/webp;base64,…" → "image/webp"). */
function iconMime(src: string): string {
  return src.match(/^data:([^;,]+)[;,]/)?.[1] ?? "image/png";
}

/**
 * Web App Manifest — makes the site installable (PWA) and supplies the icon.
 * Reuses the brand mark (uploaded logo, else persona photo) as-is; it's a small
 * inline image, so the largest icon may be a touch soft, which is fine here.
 * Next serves this at /manifest.webmanifest and links it automatically.
 */
export default function manifest(): MetadataRoute.Manifest {
  const icon = resolveIconSource(config.site, config.persona);
  return {
    name: config.site.name,
    short_name: config.site.name,
    description: config.site.description,
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: icon
      ? [
          { src: icon, sizes: "any", type: iconMime(icon), purpose: "any" },
          { src: icon, sizes: "512x512", type: iconMime(icon), purpose: "maskable" },
        ]
      : [],
  };
}
