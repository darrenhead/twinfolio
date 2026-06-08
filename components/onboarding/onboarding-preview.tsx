"use client";

import { useCallback, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";

import type { TwinfolioConfig } from "@/lib/config/schema";
import type { ThemeMode, ThemePayload } from "@/lib/theme/schema";

/**
 * Live preview of the owner's REAL public site, embedded as a same-origin iframe
 * — so the onboarding wizard shows a pixel-accurate, interactive render instead
 * of a hand-built mock. Mirrors the Theme Studio's SitePreview, but additionally
 * pushes the DRAFT persona/identity (name, hero subtitle, avatar, role,
 * positioning, guardrails) into the framed site so the preview reflects what the
 * owner is typing before anything is ever saved.
 *
 * The iframe loads `/?preview=1`. Two messages are posted on every prop change,
 * on iframe load, and whenever the framed site announces it's ready:
 *   • {type:"twinfolio-theme", payload, mode}      → PreviewThemeBridge repaints
 *   • {type:"twinfolio-preview-identity", payload} → the preview chat surface
 *
 * Both are same-origin only; the framed site gates on `?preview=1` itself.
 */
export function OnboardingPreview({
  draft,
  themePayload,
  mode,
}: {
  /** The working onboarding draft — persona/identity is read from here. */
  draft: TwinfolioConfig;
  /** Chosen draft theme (null = the framed site keeps its current theme). */
  themePayload: ThemePayload | null;
  /** Resolved light/dark mode for the theme repaint. */
  mode: ThemeMode;
}) {
  const t = useTranslations("onboarding");
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const persona = draft.persona;
  const name = persona.name ?? "";
  const heroSubtitle = persona.heroSubtitle ?? "";
  const avatar = persona.avatar ?? "";
  const role = persona.role ?? "";
  const positioning = persona.positioning ?? "";
  // guardrails is an array in config; the wire contract is a single string —
  // join with newlines so the framed preview can splice it into the system prompt.
  const guardrails = Array.isArray(persona.guardrails)
    ? persona.guardrails.join("\n")
    : (persona.guardrails ?? "");

  const post = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    const origin = window.location.origin;
    // (a) Theme — only when a draft theme is in play; otherwise the framed site
    //     keeps whatever theme it loaded with.
    if (themePayload) {
      win.postMessage({ type: "twinfolio-theme", payload: themePayload, mode }, origin);
    }
    // (b) Identity — always, so the live preview tracks every keystroke.
    win.postMessage(
      {
        type: "twinfolio-preview-identity",
        payload: { name, heroSubtitle, avatar, role, positioning, guardrails },
      },
      origin,
    );
  }, [themePayload, mode, name, heroSubtitle, avatar, role, positioning, guardrails]);

  // Re-post whenever the draft identity, theme, or mode changes.
  useEffect(() => {
    post();
  }, [post]);

  // Push the current state as soon as the framed site announces it's listening.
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
      title={t("preview.liveLabel")}
      onLoad={post}
      className="bg-background h-full w-full rounded-xl border-0"
    />
  );
}
