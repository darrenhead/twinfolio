"use client";

import { useCallback, useEffect, useRef } from "react";

import { useThemeStudio } from "@/components/theme-studio/theme-context";

/**
 * Live preview of the owner's REAL public site, embedded as a same-origin iframe
 * — so it's pixel-accurate AND interactive (the real sidebar, header, and a
 * working chat). The studio posts the draft theme to the iframe on every edit;
 * the site's PreviewThemeBridge applies it to <html>, so the embedded site
 * repaints with the unsaved theme without anything being saved.
 *
 * The iframe loads `/?preview=1`, which runs the chat ephemerally (no history
 * persistence, no URL swap) — see ChatSurface's `preview` mode.
 */
export function SitePreview() {
  const { payload, mode } = useThemeStudio();
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const post = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage({ type: "twinfolio-theme", payload, mode }, window.location.origin);
  }, [payload, mode]);

  // Re-post whenever the draft theme or mode changes.
  useEffect(() => {
    post();
  }, [post]);

  // Push the current theme as soon as the embedded bridge announces it's ready.
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      if ((e.data as { type?: string })?.type === "twinfolio-preview-ready") post();
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [post]);

  return (
    <iframe
      ref={iframeRef}
      src="/?preview=1"
      title="Live preview of your site"
      onLoad={post}
      className="bg-background h-full w-full border-0"
    />
  );
}
