"use client";

import { useEffect } from "react";

import { applyThemeToElement } from "@/lib/theme/apply-theme";
import type { ThemeMode, ThemePayload } from "@/lib/theme/schema";

/**
 * Mounted in the public layout. A NO-OP on the live top-level site. When the
 * site is embedded as a preview iframe inside the admin Theme Studio
 * (`/?preview=1`), it listens for theme drafts postMessaged from the parent
 * window and applies them to <html>, so the real site repaints with the
 * owner's unsaved theme in real time.
 *
 * Gated twice for safety: only runs when actually framed AND when the
 * `?preview=1` flag is present, and only accepts same-origin messages.
 */
export function PreviewThemeBridge() {
  useEffect(() => {
    if (typeof window === "undefined" || window.self === window.top) return;
    if (new URLSearchParams(window.location.search).get("preview") == null) return;

    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const d = e.data as { type?: string; payload?: ThemePayload; mode?: ThemeMode };
      if (d?.type !== "twinfolio-theme" || !d.payload || !d.mode) return;
      applyThemeToElement(document.documentElement, d.payload, d.mode);
    };

    window.addEventListener("message", onMessage);
    // Ask the studio to push the current draft now that we're listening.
    window.parent.postMessage({ type: "twinfolio-preview-ready" }, window.location.origin);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  return null;
}
