"use client";

import { useEffect } from "react";

import { applyThemeToElement } from "@/lib/theme/apply-theme";
import type { ThemeMode, ThemePayload } from "@/lib/theme/schema";

/**
 * Mounted in the public layout. A NO-OP on the live top-level site. When the
 * site is embedded as a preview iframe inside the admin Theme Studio or the
 * onboarding wizard (`/?preview=1`), it listens for drafts postMessaged from the
 * parent window and applies them in real time, so the real site repaints with
 * the owner's unsaved theme — and, in onboarding, their draft identity.
 *
 * Two message types:
 *  - `twinfolio-theme`            → applies the draft oklch tokens to <html>.
 *  - `twinfolio-preview-identity` → swaps the sidebar brand wordmark to the
 *    draft name so the rail reads "Chika Head" instead of the shipped example
 *    owner. Ephemeral DOM sync only — never persisted.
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
      // The two message types carry different payload shapes; type the union
      // loosely (theme payload OR an identity payload whose name is read here).
      const d = e.data as {
        type?: string;
        payload?: ThemePayload | { name?: unknown };
        mode?: ThemeMode;
      };
      if (d?.type === "twinfolio-theme" && d.payload && d.mode) {
        applyThemeToElement(document.documentElement, d.payload as ThemePayload, d.mode);
        return;
      }
      if (d?.type === "twinfolio-preview-identity" && d.payload) {
        // Swap the wordmark's name text node in place. The identity message
        // carries the draft name under payload.name (same wire contract as the
        // preview chat surface). Empty/non-string names are ignored so a
        // half-typed draft never blanks the rail.
        const rawName = (d.payload as { name?: unknown }).name;
        const name = typeof rawName === "string" ? rawName.trim() : "";
        if (!name) return;
        const span = document.querySelector<HTMLElement>(
          "[data-brand-name] .font-semibold",
        );
        if (span) span.textContent = name;
      }
    };

    window.addEventListener("message", onMessage);
    // Ask the studio to push the current draft now that we're listening.
    window.parent.postMessage({ type: "twinfolio-preview-ready" }, window.location.origin);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  return null;
}
