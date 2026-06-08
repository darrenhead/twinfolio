"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { CheckCircle2, Database, Loader2, MessagesSquare, Sparkles, Upload } from "lucide-react";

import type { ServerFlags, StepProps } from "@/components/onboarding/types";
import { KeyField } from "@/components/onboarding/key-field";
import { CollapsibleSection, TextAreaField } from "@/components/onboarding/fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ACCEPT_RICH } from "@/lib/rag/corpus-formats";

/**
 * Corpus step — deliberately calm. The fast path is "your story": paste text or
 * drop a file, and you're done (skip the rest). Keys + indexing and the optional
 * interview live behind disclosures so the step isn't a wall. Everything here is
 * optional — Next always works; you can ground your twin later from the admin.
 */
export function CorpusStep({ draft, update, serverFlags, startInterview }: StepProps) {
  const t = useTranslations("onboarding");
  const router = useRouter();
  const { hasOpenRouter, hasGemini, storeName, contentFiles, ragBackend } = serverFlags;
  // "store ready" is a File-Search concept — the local backend writes vectors to
  // a file, not a managed Gemini store — so only treat a store as provisioned on
  // the filesearch backend.
  const storeProvisioned = ragBackend === "filesearch" && storeName.trim().length > 0;
  // The index gate follows the BACKEND, not the Gemini key: local memory embeds
  // through OpenRouter (no Gemini needed), File Search needs Gemini, and the
  // none backend doesn't retrieve at all. /api/corpus/provision already routes
  // by backend, so we only have to mirror its requirement here.
  const localBackend = ragBackend === "local";
  const fileSearchBackend = ragBackend === "filesearch";
  const noneBackend = ragBackend === "none";
  const canIndex = localBackend ? hasOpenRouter : fileSearchBackend ? hasGemini : false;
  // The interview PRODUCES corpus content, so it doesn't need a pre-provisioned
  // store. Text mode needs OpenRouter; voice mode needs Gemini — either one lets
  // you start (the interview page offers whichever modes are available).
  const canInterview = hasOpenRouter || hasGemini;
  const canVoice = hasGemini;
  const seedText = draft.rag.seedText ?? "";

  const [provisioning, setProvisioning] = React.useState(false);

  const refresh = React.useCallback(() => router.refresh(), [router]);

  const provision = React.useCallback(async () => {
    setProvisioning(true);
    try {
      const res = await fetch("/api/corpus/provision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seedText }),
      });
      const data = (await res.json().catch(() => null)) as
        | { storeName?: string; indexed?: number; note?: string; message?: string; error?: string }
        | null;
      if (!res.ok) {
        toast.error(data?.message ?? data?.error ?? t("corpus.toast.indexFailed"));
        return;
      }
      toast.success(t("corpus.toast.indexed"), {
        description:
          data?.indexed != null
            ? t("corpus.toast.indexedCount", { count: data.indexed })
            : undefined,
      });
      refresh();
    } catch {
      toast.error(t("corpus.toast.indexNetworkError"));
    } finally {
      setProvisioning(false);
    }
  }, [seedText, refresh, t]);

  const handleStartInterview = React.useCallback(() => {
    // Launch in place — the interview takes over the main area and returns here
    // when done, so the half-filled wizard draft survives. Prefer voice when a
    // Gemini key is present, else go straight to text.
    startInterview(canVoice ? "voice" : "text");
  }, [startInterview, canVoice]);

  return (
    <div className="space-y-7">
      {/* Gemini is OPTIONAL: on the default local backend, memory runs on your
          OpenRouter key — Gemini only ADDS realtime voice (and the File Search
          backend). The chat key (OpenRouter) is collected in the Models step, so
          this section is Gemini-only. Open by default so the bonus is visible. */}
      <CollapsibleSection
        title={t("corpus.keys.title")}
        description={t("corpus.keys.description")}
        defaultOpen
      >
        <p className="text-xs leading-relaxed text-muted-foreground">
          {t.rich("corpus.keys.intro", {
            optional: (chunks) => <span className="font-medium text-foreground">{chunks}</span>,
          })}
        </p>
        <div className="space-y-2">
          <KeyField provider="gemini" label={t("corpus.keys.geminiLabel")} present={hasGemini} onSaved={refresh} />
        </div>
      </CollapsibleSection>

      {/* HERO: the interview — the richest path. The TEXT interview runs on the
          chat key (OpenRouter, set in the Models step); a Gemini key ADDS realtime
          voice. Voice is a bonus, never a requirement — so when neither key is
          present we invite, not block. */}
      <section className="border-primary/30 bg-primary/[0.04] space-y-3 rounded-xl border p-4">
        <div className="space-y-1">
          <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            <Sparkles className="size-4 text-primary" aria-hidden />
            {t("corpus.interview.title")}
            <Badge variant="secondary">{t("corpus.interview.recommended")}</Badge>
          </h3>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {canVoice
              ? t("corpus.interview.descriptionVoice")
              : t("corpus.interview.descriptionText")}
          </p>
        </div>
        <Button type="button" onClick={handleStartInterview} disabled={!canInterview} className="w-fit">
          <MessagesSquare className="size-4" aria-hidden />
          {t("corpus.interview.startButton")}
        </Button>
        {!canInterview ? (
          <p className="text-xs text-muted-foreground">{t("corpus.interview.needKey")}</p>
        ) : !canVoice ? (
          <p className="text-xs text-muted-foreground">{t("corpus.interview.textReady")}</p>
        ) : (
          <p className="text-xs text-muted-foreground">{t("corpus.interview.voiceReady")}</p>
        )}
      </section>

      {/* Or add it yourself — collapsible to keep the step calm. */}
      <CollapsibleSection
        title={t("corpus.manual.title")}
        description={t("corpus.manual.description")}
      >
        <TextAreaField
          id="corpus-seed"
          label={t("corpus.manual.storyLabel")}
          value={seedText}
          onChange={(v) => update("rag", { seedText: v })}
          placeholder={t("corpus.manual.storyPlaceholder")}
          rows={4}
        />
        <StoryFiles contentFiles={contentFiles} onUploaded={refresh} backend={ragBackend} />

        {storeProvisioned ? (
          // File-Search-specific: only the Gemini backend has a managed store to
          // name. Local vectors live in a file; none doesn't retrieve.
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <CheckCircle2 className="size-4 shrink-0 text-primary" aria-hidden />
            <span>
              {t("corpus.manual.storeReady")}{" "}
              <span className="font-mono text-xs text-foreground">{storeName}</span>
            </span>
          </div>
        ) : noneBackend ? (
          // Retrieval is off — indexing does nothing until it's turned back on.
          <p className="text-xs text-muted-foreground">{t("corpus.manual.indexNoneOff")}</p>
        ) : (
          <div className="space-y-1.5">
            <Button type="button" size="sm" onClick={provision} disabled={!canIndex || provisioning} className="w-fit">
              {provisioning ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  {t("corpus.manual.indexing")}
                </>
              ) : (
                <>
                  <Database className="size-4" aria-hidden />
                  {t("corpus.manual.indexButton")}
                </>
              )}
            </Button>
            <p className="text-xs text-muted-foreground">
              {localBackend
                ? hasOpenRouter
                  ? t("corpus.manual.indexHintLocal")
                  : t("corpus.manual.indexNeedKeyLocal")
                : hasGemini
                  ? t("corpus.manual.indexHint")
                  : t("corpus.manual.indexNeedKey")}
            </p>
          </div>
        )}
      </CollapsibleSection>
    </div>
  );
}

/**
 * Compact dropzone that uploads into the corpus dir — accepts every format the
 * admin Knowledge section does (markdown, text, PDF, Office docs, PNG/JPEG) via
 * ACCEPT_RICH, so onboarding and admin stay in lockstep.
 */
function StoryFiles({
  contentFiles,
  onUploaded,
  backend,
}: {
  contentFiles: number;
  onUploaded: () => void;
  backend: ServerFlags["ragBackend"];
}) {
  const t = useTranslations("onboarding");
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  const upload = React.useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) return;
      const form = new FormData();
      Array.from(files).forEach((f) => form.append("files", f));
      setBusy(true);
      try {
        const res = await fetch("/api/corpus/upload", { method: "POST", body: form });
        const data = (await res.json().catch(() => null)) as
          | { count?: number; message?: string; error?: string }
          | null;
        if (!res.ok) {
          toast.error(data?.message ?? data?.error ?? t("corpus.upload.addFailed"));
          return;
        }
        toast.success(t("corpus.upload.added", { count: data?.count ?? 0 }));
        onUploaded();
      } catch {
        toast.error(t("corpus.upload.networkError"));
      } finally {
        setBusy(false);
      }
    },
    [onUploaded, t],
  );

  return (
    <>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void upload(e.dataTransfer.files);
        }}
        className={cn(
          "flex w-full items-center justify-center gap-2 rounded-lg border border-dashed px-3 py-2.5 text-xs transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/30",
          dragging
            ? "border-primary bg-primary/5 text-primary"
            : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground",
        )}
      >
        {busy ? (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        ) : (
          <Upload className="size-4" aria-hidden />
        )}
        <span>
          {busy ? t("corpus.upload.uploading") : t("corpus.upload.dropzone")}
          <span className="text-muted-foreground/70"> · docs · PDF · images</span>
          {contentFiles > 0 ? (
            <span className="text-muted-foreground/70">
              {" · "}
              {t("corpus.upload.inCorpus", { count: contentFiles })}
            </span>
          ) : null}
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_RICH}
        multiple
        className="hidden"
        onChange={(e) => {
          void upload(e.target.files);
          e.target.value = "";
        }}
      />
      {backend === "local" ? (
        // Honest about the local backend's reach: it text-extracts text/markdown
        // and captions images, but does NOT pull text out of PDFs/Office docs —
        // that needs the File Search (Gemini) backend. The dropzone still accepts
        // them (upload always works); they just won't ground on local.
        <p className="text-xs leading-relaxed text-muted-foreground/80">
          {t("corpus.upload.pdfLocalNote")}
        </p>
      ) : null}
    </>
  );
}

export default CorpusStep;
