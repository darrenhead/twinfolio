"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { CheckCircle2, Database, FileText, Loader2, MessagesSquare, Sparkles, Upload, X } from "lucide-react";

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
  const { hasOpenRouter, hasGemini, storeName, contentList } = serverFlags;
  // The working retrieval backend is the DRAFT's (what gets saved + what we index
  // into) — NOT the server's persisted one — so a choice made here drives both
  // indexing and the saved config.
  const backend = draft.rag.backend;
  const localBackend = backend === "local";
  const fileSearchBackend = backend === "filesearch";
  const noneBackend = backend === "none";
  // Optimistic Gemini presence: a Save/Disconnect in this mount overrides the
  // server-rendered flag until the env reload catches up (the DELETE route
  // can't clear process.env, so a refresh alone may still claim Connected).
  const [geminiOverride, setGeminiOverride] = React.useState<boolean | null>(null);
  const geminiPresent = geminiOverride ?? hasGemini;
  // When a Gemini key appears while Local memory is selected, OFFER File Search
  // (it adds Office-doc extraction) instead of silently switching — an auto-flip
  // strands already-indexed local vectors and changes the production env story.
  // "Keep Local" / "Switch" both dismiss the callout for this mount.
  const [unlockDismissed, setUnlockDismissed] = React.useState(false);
  // "store ready" is a File-Search concept — the local backend writes vectors to
  // a file, not a managed Gemini store — so only treat a store as provisioned on
  // the filesearch backend. The index gate mirrors /api/corpus/provision's
  // requirement: local needs OpenRouter, File Search needs Gemini, none is off.
  const storeProvisioned = fileSearchBackend && storeName.trim().length > 0;
  const canIndex = localBackend ? hasOpenRouter : fileSearchBackend ? geminiPresent : false;
  // The interview PRODUCES corpus content, so it doesn't need a pre-provisioned
  // store. Text mode needs OpenRouter; voice mode needs Gemini — either one lets
  // you start (the interview page offers whichever modes are available).
  const canInterview = hasOpenRouter || geminiPresent;
  const canVoice = geminiPresent;
  const seedText = draft.rag.seedText ?? "";

  const [provisioning, setProvisioning] = React.useState(false);

  const refresh = React.useCallback(() => router.refresh(), [router]);

  const provision = React.useCallback(async () => {
    setProvisioning(true);
    try {
      const res = await fetch("/api/corpus/provision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Send the chosen backend so the route can provision File Search BEFORE
        // the draft is saved (the owner picked Gemini for PDFs/docs).
        body: JSON.stringify({ seedText, backend }),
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
  }, [seedText, backend, refresh, t]);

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
          <KeyField
            provider="gemini"
            label={t("corpus.keys.geminiLabel")}
            present={geminiPresent}
            onSaved={() => {
              setGeminiOverride(true);
              refresh();
            }}
            onRemoved={() => {
              setGeminiOverride(false);
              refresh();
            }}
          />
        </div>
      </CollapsibleSection>

      {/* Backend choice — shown once a Gemini key unlocks File Search. Both
          backends read text, Markdown, PDFs & images; File Search adds Office
          docs via the managed Gemini store. The choice stays the owner's: a new
          Gemini key shows the unlock callout below, never an auto-switch. */}
      {geminiPresent && !noneBackend ? (
        <div className="space-y-3">
          {localBackend && !unlockDismissed ? (
            <FileSearchUnlockCallout
              onSwitch={() => {
                setUnlockDismissed(true);
                update("rag", { backend: "filesearch" });
              }}
              onKeep={() => setUnlockDismissed(true)}
            />
          ) : null}
          <BackendChoice value={backend} onChange={(b) => update("rag", { backend: b })} />
        </div>
      ) : null}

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

      {/* Add your content — uploading leads (the primary path); the typed story
          is the smaller fallback below it. */}
      <CollapsibleSection
        title={t("corpus.manual.title")}
        description={t("corpus.manual.description")}
      >
        {/* PRIMARY: drop files — they auto-index — and see what's in your corpus. */}
        <StoryFiles files={contentList} onChanged={refresh} backend={backend} />

        {/* SECONDARY: or just type a few lines, then index it. */}
        <div className="space-y-2 border-t border-border/50 pt-5">
          <TextAreaField
            id="corpus-seed"
            label={t("corpus.manual.storyLabel")}
            value={seedText}
            onChange={(v) => update("rag", { seedText: v })}
            placeholder={t("corpus.manual.storyPlaceholder")}
            rows={3}
          />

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
                  : geminiPresent
                    ? t("corpus.manual.indexHint")
                    : t("corpus.manual.indexNeedKey")}
              </p>
            </div>
          )}
        </div>
      </CollapsibleSection>
    </div>
  );
}

/**
 * The PRIMARY add-content path: a prominent dropzone (accepts every format the
 * admin Knowledge section does via ACCEPT_RICH) plus the live list of what's
 * already in the corpus, each removable. Uploads INDEX AUTOMATICALLY (the upload
 * route auto-provisions + embeds) — no separate "Index" click needed for files.
 */
function StoryFiles({
  files,
  onChanged,
  backend,
}: {
  files: { name: string; ext: string }[];
  onChanged: () => void;
  backend: ServerFlags["ragBackend"];
}) {
  const t = useTranslations("onboarding");
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [removing, setRemoving] = React.useState<string | null>(null);

  const upload = React.useCallback(
    async (fileList: FileList | null) => {
      if (!fileList || fileList.length === 0) return;
      const form = new FormData();
      Array.from(fileList).forEach((f) => form.append("files", f));
      setBusy(true);
      try {
        // Pass the DRAFT backend so an onboarding upload indexes into the chosen
        // store even before the config is saved (auto-provisions File Search).
        const res = await fetch(`/api/corpus/upload?backend=${encodeURIComponent(backend)}`, {
          method: "POST",
          body: form,
        });
        const data = (await res.json().catch(() => null)) as
          | { count?: number; indexed?: boolean; unindexableNote?: string; message?: string; error?: string }
          | null;
        if (!res.ok) {
          toast.error(data?.message ?? data?.error ?? t("corpus.upload.addFailed"));
          return;
        }
        const count = data?.count ?? 0;
        // Reflect the truth: did it actually index, or just save?
        toast.success(
          data?.indexed ? t("corpus.upload.indexed", { count }) : t("corpus.upload.added", { count }),
          { description: data?.unindexableNote || undefined },
        );
        onChanged();
      } catch {
        toast.error(t("corpus.upload.networkError"));
      } finally {
        setBusy(false);
      }
    },
    [onChanged, t, backend],
  );

  const remove = React.useCallback(
    async (name: string) => {
      setRemoving(name);
      try {
        const res = await fetch("/api/corpus/files", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name }),
        });
        const data = (await res.json().catch(() => null)) as
          | { ok?: boolean; stillCommitted?: boolean; message?: string; error?: string }
          | null;
        if (!res.ok) {
          toast.error(data?.message ?? data?.error ?? t("corpus.upload.removeFailed"));
          return;
        }
        if (data?.stillCommitted) {
          // The uploaded copy is gone, but a committed copy ships with the repo
          // (read-only in prod) and will keep grounding answers — say so
          // honestly instead of toasting an unconditional "Removed".
          toast.warning(t("corpus.upload.removedStillCommitted", { name }), {
            description: data.message || undefined,
          });
        } else {
          toast.success(t("corpus.upload.removed", { name }));
        }
        onChanged();
      } catch {
        toast.error(t("corpus.upload.removeFailed"));
      } finally {
        setRemoving(null);
      }
    },
    [onChanged, t],
  );

  return (
    <div className="space-y-3">
      {/* Prominent dropzone — the lead action. */}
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
          "flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/30",
          dragging
            ? "border-primary bg-primary/5 text-primary"
            : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground",
        )}
      >
        {busy ? (
          <Loader2 className="size-6 animate-spin" aria-hidden />
        ) : (
          <Upload className="size-6" aria-hidden />
        )}
        <span className="text-foreground text-sm font-medium">
          {busy ? t("corpus.upload.uploading") : t("corpus.upload.dropzone")}
        </span>
        <span className="text-muted-foreground/70 text-xs">
          docs · PDF · images · {t("corpus.upload.autoIndexed")}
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

      {/* What's in the corpus — so you can SEE (and remove) what you've added. */}
      {files.length > 0 ? (
        <div className="space-y-1.5">
          <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
            {t("corpus.upload.listTitle")}
          </p>
          <ul className="space-y-1.5">
            {files.map((f) => (
              <li
                key={f.name}
                className="border-border bg-card/40 flex items-center gap-2.5 rounded-lg border px-3 py-2"
              >
                <FileText className="text-primary/70 size-4 shrink-0" aria-hidden />
                <span className="min-w-0 flex-1 truncate font-mono text-xs">{f.name}</span>
                <button
                  type="button"
                  onClick={() => void remove(f.name)}
                  disabled={removing === f.name}
                  aria-label={t("corpus.upload.removeAria", { name: f.name })}
                  className="text-muted-foreground hover:text-destructive flex size-6 shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-50"
                >
                  {removing === f.name ? (
                    <Loader2 className="size-3.5 animate-spin" aria-hidden />
                  ) : (
                    <X className="size-3.5" aria-hidden />
                  )}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {backend === "local" ? (
        // Honest about the local backend's reach: text, Markdown, PDFs (unpdf) and
        // images all ground; Office docs need the File Search (Gemini) backend.
        <p className="text-xs leading-relaxed text-muted-foreground/80">
          {t("corpus.upload.pdfLocalNote")}
        </p>
      ) : null}
    </div>
  );
}

/**
 * One-time "File Search is unlocked" offer, shown when a Gemini key appears
 * while Local memory is selected. Switching is an explicit tap — never automatic
 * — because the flip changes what ships (committed local index vs. managed
 * store + extra env vars) and would strand any already-indexed local vectors.
 */
function FileSearchUnlockCallout({
  onSwitch,
  onKeep,
}: {
  onSwitch: () => void;
  onKeep: () => void;
}) {
  const t = useTranslations("onboarding");
  return (
    <div className="border-primary/30 bg-primary/[0.04] space-y-2 rounded-lg border p-3">
      <p className="flex items-center gap-1.5 text-sm font-medium">
        <Sparkles className="size-4 text-primary" aria-hidden />
        {t("corpus.backend.unlockTitle")}
      </p>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {t("corpus.backend.unlockBody")}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" onClick={onSwitch}>
          {t("corpus.backend.unlockSwitch")}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onKeep}>
          {t("corpus.backend.unlockKeep")}
        </Button>
      </div>
    </div>
  );
}

/**
 * Two-card chooser for the retrieval backend, shown once a Gemini key unlocks
 * File Search. Both read text, Markdown, PDFs & images; File Search adds Office
 * docs via the managed Gemini store, while Local embeds through OpenRouter and
 * ships its index with the site.
 */
function BackendChoice({
  value,
  onChange,
}: {
  value: ServerFlags["ragBackend"];
  onChange: (b: "local" | "filesearch") => void;
}) {
  const t = useTranslations("onboarding");
  const opts = [
    {
      key: "filesearch" as const,
      label: t("corpus.backend.fileSearchLabel"),
      desc: t("corpus.backend.fileSearchDesc"),
    },
    {
      key: "local" as const,
      label: t("corpus.backend.localLabel"),
      desc: t("corpus.backend.localDesc"),
    },
  ];
  return (
    <section className="space-y-2">
      <p className="text-sm font-medium">{t("corpus.backend.title")}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {opts.map((o) => {
          const active = value === o.key;
          return (
            <button
              key={o.key}
              type="button"
              onClick={() => onChange(o.key)}
              aria-pressed={active}
              className={cn(
                "rounded-lg border p-3 text-start transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/30",
                active
                  ? "border-primary bg-primary/[0.04]"
                  : "border-border hover:border-primary/40",
              )}
            >
              <span className="block text-sm font-medium">{o.label}</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                {o.desc}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export default CorpusStep;
