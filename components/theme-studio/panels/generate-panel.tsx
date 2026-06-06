"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { Dices, Loader2, Sparkles } from "lucide-react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowUp02Icon, Attachment01Icon, Link01Icon } from "@hugeicons/core-free-icons";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useThemeStudio } from "@/components/theme-studio/theme-context";
import { fileToScreenshotDataUrl } from "@/components/onboarding/avatar-upload";
import { autoFixToAA } from "@/lib/theme/a11y";
import { randomizeTheme } from "@/lib/theme/randomize";
import { CHIP_POOL, PLACEHOLDERS, sample } from "@/lib/theme/vibe-pool";
import type { ThemePayload } from "@/lib/theme/schema";
import { cn } from "@/lib/utils";

/**
 * The Theme Studio "Generate" tab. Three real generation methods, one composer:
 *   - a free-text VIBE,
 *   - an attached SCREENSHOT (paperclip → vision model samples palette + mood),
 *   - a pasted URL (link → server fetches the site + infers a theme).
 * Plus a "Surprise me" that randomizes locally (no key, no network) and a
 * shuffleable suggestion-chip grid (press Space on the panel to reshuffle).
 *
 * Generation is key-gated (`hasOpenRouter`) only — there's no usage cap: this is
 * the owner's admin running on the owner's own key/quota.
 */
export function GeneratePanel({ hasOpenRouter = true }: { hasOpenRouter?: boolean }) {
  const t = useTranslations("themeStudio");
  const { dispatch, payload } = useThemeStudio();

  const [vibe, setVibe] = useState("");
  const [image, setImage] = useState<{ dataUrl: string; name: string } | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [urlDraft, setUrlDraft] = useState("");
  const [urlOpen, setUrlOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [needsKey, setNeedsKey] = useState(false);
  // The first 6 of the pool are the curated default set (deterministic → no
  // hydration mismatch); pressing Space reshuffles from the full pool.
  const [chips, setChips] = useState<string[]>(() => CHIP_POOL.slice(0, 6));
  const [phIdx, setPhIdx] = useState(0);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const idle = !vibe.trim() && !image && !url;
  const sendDisabled = busy || idle || !hasOpenRouter;
  const chipsDisabled = !hasOpenRouter || busy;

  // Auto-grow the textarea (mirrors composer.tsx).
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [vibe]);

  // Rotate the placeholder while the user hasn't typed.
  useEffect(() => {
    if (vibe.trim()) return;
    const id = setInterval(() => setPhIdx((i) => (i + 1) % PLACEHOLDERS.length), 3500);
    return () => clearInterval(id);
  }, [vibe]);

  // Space reshuffles the chips — but ONLY on bare panel focus, never while
  // typing in a field or over a control (so Space still types a space).
  function onRootKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.code !== "Space") return;
    const t = e.target as HTMLElement;
    if (t.closest("textarea, input, [contenteditable], button, a")) return;
    e.preventDefault();
    setChips(sample(CHIP_POOL, 6));
  }

  async function generate(input: { vibe?: string; imageDataUrl?: string; url?: string }) {
    if (busy || !hasOpenRouter) return;
    setBusy(true);
    setNeedsKey(false);

    const presetName = input.imageDataUrl
      ? t("presetFromScreenshot")
      : input.url
        ? t("presetFromUrl", { host: input.url.replace(/^https?:\/\//, "").slice(0, 32) })
        : t("presetFromVibe", { vibe: input.vibe ?? "" });

    const reqBody = input.imageDataUrl
      ? { mode: "image", image: input.imageDataUrl, vibe: input.vibe || undefined }
      : input.url
        ? { mode: "url", url: input.url, vibe: input.vibe || undefined }
        : { mode: "vibe", vibe: (input.vibe ?? "").trim() };

    try {
      const res = await fetch("/api/theme/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reqBody),
      });
      if (res.status === 503) {
        setNeedsKey(true);
        return;
      }
      if (!res.ok) {
        const j = (await res.json().catch(() => null)) as { message?: string } | null;
        toast.error(j?.message ?? t("toastGenerateFailed"));
        return;
      }
      const data = (await res.json()) as { payload?: ThemePayload };
      if (data?.payload) {
        const { payload: fixed } = autoFixToAA(data.payload);
        dispatch({ type: "set-payload", payload: fixed, presetName });
        toast.success(t("toastThemeGenerated"), { description: t("toastAutoFixedToAA") });
      }
    } catch {
      toast.error(t("toastGenerateNetworkError"));
    } finally {
      setBusy(false);
    }
  }

  // Surprise me — client-only randomize. ZERO keys, no network, no daily count.
  function surprise() {
    if (busy) return;
    const { payload: next, label } = randomizeTheme(payload);
    dispatch({ type: "set-payload", payload: next, presetName: label });
    toast.success(t("toastSurprise", { label }));
  }

  async function onPickImage(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error(t("toastChooseImage"));
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error(t("toastImageTooLarge"));
      return;
    }
    try {
      const dataUrl = await fileToScreenshotDataUrl(file);
      setImage({ dataUrl, name: file.name });
    } catch {
      toast.error(t("toastImageReadFailed"));
    }
  }

  function submitComposer() {
    if (image) return void generate({ imageDataUrl: image.dataUrl, vibe: vibe.trim() || undefined });
    if (url) return void generate({ url, vibe: vibe.trim() || undefined });
    if (vibe.trim()) return void generate({ vibe: vibe.trim() });
  }

  function commitUrl() {
    const u = urlDraft.trim();
    setUrl(u || null);
    setUrlOpen(false);
    setUrlDraft("");
  }

  return (
    <div className="flex h-full flex-col" tabIndex={-1} onKeyDown={onRootKeyDown}>
      {/* HERO */}
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-6 text-center">
        <div className="border-border bg-muted/40 flex size-12 items-center justify-center rounded-2xl border">
          <Sparkles className="text-foreground/80 size-5" aria-hidden />
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-semibold">{t("generateTitle")}</h3>
          <p className="text-muted-foreground text-[13px]">
            {t("generateSubtitle")}
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-full"
          onClick={surprise}
          disabled={busy}
        >
          <Dices className="size-4" /> {t("surpriseMe")}
        </Button>

        <div
          role="group"
          aria-label={t("themeSuggestionsAriaLabel")}
          className="grid w-full max-w-[360px] grid-cols-2 gap-2"
        >
          {chips.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={chipsDisabled}
              onClick={() => {
                setVibe(chip);
                void generate({ vibe: chip });
              }}
              className="border-border text-muted-foreground hover:bg-muted hover:text-foreground truncate rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors disabled:opacity-50"
            >
              {chip}
            </button>
          ))}
        </div>

        <p className="text-muted-foreground text-[11px]">
          {t("typeYourOwnVibePrefix")}{" "}
          <kbd className="border-border rounded border px-1 font-sans">Space</kbd> {t("typeYourOwnVibeSuffix")}
        </p>
      </div>

      {/* COMPOSER */}
      <div className="shrink-0 p-3">
        <div className="bg-card focus-within:ring-ring/40 flex flex-col gap-1.5 rounded-[28px] border p-2 shadow-sm transition-shadow focus-within:shadow-md focus-within:ring-4">
          {image || url ? (
            <div className="flex flex-wrap gap-1.5 px-1 pt-1">
              {image ? (
                <span className="bg-muted inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px]">
                  <span className="max-w-[160px] truncate">{image.name}</span>
                  <button
                    type="button"
                    onClick={() => setImage(null)}
                    aria-label={t("removeImage")}
                    className="text-muted-foreground hover:text-foreground leading-none"
                  >
                    ×
                  </button>
                </span>
              ) : null}
              {url ? (
                <span className="bg-muted inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px]">
                  <span className="max-w-[180px] truncate">{url.replace(/^https?:\/\//, "")}</span>
                  <button
                    type="button"
                    onClick={() => setUrl(null)}
                    aria-label={t("removeUrl")}
                    className="text-muted-foreground hover:text-foreground leading-none"
                  >
                    ×
                  </button>
                </span>
              ) : null}
            </div>
          ) : null}

          {urlOpen ? (
            <div className="flex items-center gap-2 px-2 pt-1">
              <HugeiconsIcon icon={Link01Icon} className="text-muted-foreground size-4 shrink-0" />
              <input
                autoFocus
                value={urlDraft}
                onChange={(e) => setUrlDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    commitUrl();
                  }
                  if (e.key === "Escape") {
                    setUrlOpen(false);
                    setUrlDraft("");
                  }
                }}
                placeholder={t("urlPlaceholder")}
                inputMode="url"
                className="placeholder:text-muted-foreground/70 flex-1 bg-transparent text-[13px] outline-none"
              />
              <button type="button" onClick={commitUrl} className="text-primary text-[12px] font-medium">
                {t("add")}
              </button>
            </div>
          ) : null}

          <textarea
            ref={textareaRef}
            value={vibe}
            onChange={(e) => setVibe(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submitComposer();
              }
            }}
            rows={1}
            placeholder={PLACEHOLDERS[phIdx]}
            aria-label={t("describeTheVibe")}
            className="placeholder:text-muted-foreground/80 max-h-[160px] min-h-[40px] w-full resize-none bg-transparent px-2 py-1.5 text-[14px] leading-6 outline-none"
          />

          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-9 rounded-full"
                onClick={() => fileInputRef.current?.click()}
                aria-label={t("attachScreenshot")}
                title={t("attachScreenshot")}
              >
                <HugeiconsIcon icon={Attachment01Icon} className="size-[18px]" strokeWidth={1.5} />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={cn("size-9 rounded-full", urlOpen && "bg-muted text-foreground")}
                onClick={() => setUrlOpen((v) => !v)}
                aria-label={t("pasteUrl")}
                title={t("pasteUrl")}
              >
                <HugeiconsIcon icon={Link01Icon} className="size-[18px]" strokeWidth={1.5} />
              </Button>
            </div>
            <Button
              type="button"
              size="icon"
              className="size-10 rounded-full"
              onClick={submitComposer}
              disabled={sendDisabled}
              aria-label={t("generate")}
            >
              {busy ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <HugeiconsIcon icon={ArrowUp02Icon} className="size-[18px]" strokeWidth={2} />
              )}
            </Button>
          </div>
        </div>

        {!hasOpenRouter || needsKey ? (
          <p className="border-border/60 text-muted-foreground mt-2 rounded-md border border-dashed p-3 text-[11px] leading-relaxed">
            {t("keyGatePrefix")} <code className="font-mono">OPENROUTER_API_KEY</code>. {t("keyGateAddOneIn")}{" "}
            <Link
              href="/admin/settings/keys"
              className="text-foreground underline underline-offset-2 hover:opacity-80"
            >
              {t("keyGateSettingsLink")}
            </Link>{" "}
            {t("keyGateSuffix")}
          </p>
        ) : null}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            void onPickImage(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
    </div>
  );
}
