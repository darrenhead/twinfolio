"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Database, Loader2, MessagesSquare, Sparkles, Upload } from "lucide-react";

import type { StepProps } from "@/components/onboarding/types";
import { KeyField } from "@/components/onboarding/key-field";
import { CollapsibleSection, TextAreaField } from "@/components/onboarding/fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Corpus step — deliberately calm. The fast path is "your story": paste text or
 * drop a file, and you're done (skip the rest). Keys + indexing and the optional
 * interview live behind disclosures so the step isn't a wall. Everything here is
 * optional — Next always works; you can ground your twin later from the admin.
 */
export function CorpusStep({ draft, update, serverFlags, startInterview }: StepProps) {
  const router = useRouter();
  const { hasOpenRouter, hasGemini, storeName, contentFiles } = serverFlags;
  const storeProvisioned = storeName.trim().length > 0;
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
        toast.error(data?.message ?? data?.error ?? "Couldn't index your story.");
        return;
      }
      toast.success("Indexed — your twin can draw on it now", {
        description: data?.indexed != null ? `${data.indexed} item${data.indexed === 1 ? "" : "s"} in the store.` : undefined,
      });
      refresh();
    } catch {
      toast.error("Network error — couldn't index.");
    } finally {
      setProvisioning(false);
    }
  }, [seedText, refresh]);

  const handleStartInterview = React.useCallback(() => {
    // Launch in place — the interview takes over the main area and returns here
    // when done, so the half-filled wizard draft survives. Prefer voice when a
    // Gemini key is present, else go straight to text.
    startInterview(canVoice ? "voice" : "text");
  }, [startInterview, canVoice]);

  return (
    <div className="space-y-7">
      {/* Keys first AND open — they're the prerequisite for the interview, chat,
          and memory, so the fields must be visible/actionable, not hidden. */}
      <CollapsibleSection
        title="Connect your keys"
        description="Needed for the interview, chat, and memory — saved to your environment, never shown again."
        defaultOpen
      >
        <p className="text-xs leading-relaxed text-muted-foreground">
          Your twin <span className="font-medium text-foreground">talks</span> through OpenRouter and{" "}
          <span className="font-medium text-foreground">remembers</span> through Gemini File Search —
          a managed, no-database store.
        </p>
        <div className="space-y-2">
          <KeyField provider="openrouter" label="OpenRouter API key" present={hasOpenRouter} onSaved={refresh} />
          <KeyField provider="gemini" label="Gemini API key" present={hasGemini} onSaved={refresh} />
        </div>
      </CollapsibleSection>

      {/* HERO: the interview — the richest path. */}
      <section className="border-primary/30 bg-primary/[0.04] space-y-3 rounded-xl border p-4">
        <div className="space-y-1">
          <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            <Sparkles className="size-4 text-primary" aria-hidden />
            Let your twin interview you
            <Badge variant="secondary">Recommended</Badge>
          </h3>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {canVoice
              ? "A realtime voice chat (or type instead) — it asks about your work and turns your answers into rich corpus entries, right here in a few minutes."
              : "It asks about your work and turns your answers into rich corpus entries — the most context you can give it, in a few minutes."}
          </p>
        </div>
        <Button type="button" onClick={handleStartInterview} disabled={!canInterview} className="w-fit">
          <MessagesSquare className="size-4" aria-hidden />
          Start interview
        </Button>
        {!canInterview ? (
          <p className="text-xs text-muted-foreground">
            Add an OpenRouter key (text) or a Gemini key (voice) above to enable it.
          </p>
        ) : !canVoice ? (
          <p className="text-xs text-muted-foreground">
            Text interview ready. Add a Gemini key above for realtime voice.
          </p>
        ) : null}
      </section>

      {/* Or add it yourself — collapsible to keep the step calm. */}
      <CollapsibleSection
        title="Or add it yourself"
        description="A few lines, or a résumé / LinkedIn export."
      >
        <TextAreaField
          id="corpus-seed"
          label="Your story"
          value={seedText}
          onChange={(v) => update("rag", { seedText: v })}
          placeholder="A line or two — who you are, what you do, a couple of projects you're proud of."
          rows={4}
        />
        <StoryFiles contentFiles={contentFiles} onUploaded={refresh} />

        {storeProvisioned ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <CheckCircle2 className="size-4 shrink-0 text-primary" aria-hidden />
            <span>
              Indexed — store ready{" "}
              <span className="font-mono text-xs text-foreground">{storeName}</span>
            </span>
          </div>
        ) : (
          <div className="space-y-1.5">
            <Button type="button" size="sm" onClick={provision} disabled={!hasGemini || provisioning} className="w-fit">
              {provisioning ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  Indexing…
                </>
              ) : (
                <>
                  <Database className="size-4" aria-hidden />
                  Index what I&apos;ve added
                </>
              )}
            </Button>
            <p className="text-xs text-muted-foreground">
              {hasGemini
                ? "Indexes your pasted story + any uploaded files."
                : "Add a Gemini key above to index."}
            </p>
          </div>
        )}
      </CollapsibleSection>
    </div>
  );
}

/** Compact dropzone that uploads .md / .txt / .pdf into the corpus dir. */
function StoryFiles({
  contentFiles,
  onUploaded,
}: {
  contentFiles: number;
  onUploaded: () => void;
}) {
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
          toast.error(data?.message ?? data?.error ?? "Couldn't add those files.");
          return;
        }
        toast.success(`Added ${data?.count ?? 0} file${data?.count === 1 ? "" : "s"} to your corpus.`);
        onUploaded();
      } catch {
        toast.error("Network error — couldn't upload.");
      } finally {
        setBusy(false);
      }
    },
    [onUploaded],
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
          {busy ? "Uploading…" : "Drop a résumé or doc — or click to browse"}
          <span className="text-muted-foreground/70"> · .md, .txt, .pdf</span>
          {contentFiles > 0 ? (
            <span className="text-muted-foreground/70"> · {contentFiles} in corpus</span>
          ) : null}
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".md,.mdx,.txt,.pdf"
        multiple
        className="hidden"
        onChange={(e) => {
          void upload(e.target.files);
          e.target.value = "";
        }}
      />
    </>
  );
}

export default CorpusStep;
