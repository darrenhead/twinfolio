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
export function CorpusStep({ draft, update, serverFlags }: StepProps) {
  const router = useRouter();
  const { hasOpenRouter, hasGemini, storeName, contentFiles } = serverFlags;
  const storeProvisioned = storeName.trim().length > 0;
  // The interview PRODUCES corpus content, so it doesn't need a pre-provisioned
  // store — only a Gemini key (it indexes its own output). Decoupled from index.
  const canInterview = hasGemini;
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

  const startInterview = React.useCallback(() => {
    // Open in a new tab so the half-filled wizard (in-memory draft) survives.
    if (typeof window !== "undefined") window.open("/admin/corpus", "_blank", "noopener");
  }, []);

  return (
    <div className="space-y-7">
      <p className="text-sm leading-relaxed text-muted-foreground">
        Your twin answers from what you give it here. The richest way is to let it interview you —
        paste or upload works too. Skip it and add memory anytime from the admin.
      </p>

      {/* HERO: the interview — the richest path. */}
      <section className="border-primary/30 bg-primary/[0.04] space-y-3 rounded-xl border p-4">
        <div className="space-y-1">
          <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            <Sparkles className="size-4 text-primary" aria-hidden />
            Let your twin interview you
            <Badge variant="secondary">Recommended</Badge>
          </h3>
          <p className="text-xs leading-relaxed text-muted-foreground">
            It asks about your work and turns your answers into rich corpus entries — the most
            context you can give it, in a few minutes. Opens in a new tab; no indexing first.
          </p>
        </div>
        <Button type="button" onClick={startInterview} disabled={!canInterview} className="w-fit">
          <MessagesSquare className="size-4" aria-hidden />
          Start interview
        </Button>
        {!canInterview ? (
          <p className="text-xs text-muted-foreground">Add a Gemini key below to enable it.</p>
        ) : null}
      </section>

      {/* Quick alternative: paste or upload. */}
      <section className="space-y-3 border-t border-border/50 pt-6">
        <div className="space-y-0.5">
          <h3 className="text-sm font-medium">Or add it yourself</h3>
          <p className="text-xs text-muted-foreground">
            A few lines is plenty to start — or drop in your résumé / a LinkedIn export.
          </p>
        </div>
        <TextAreaField
          id="corpus-seed"
          label="Your story"
          value={seedText}
          onChange={(v) => update("rag", { seedText: v })}
          placeholder="A line or two — who you are, what you do, a couple of projects you're proud of."
          rows={4}
        />
        <StoryFiles contentFiles={contentFiles} onUploaded={refresh} />
      </section>

      {/* Keys + indexing — progressive disclosure. */}
      <CollapsibleSection
        title="Connect keys & index"
        description="Needed before your twin can chat or remember. Keys save to your environment, never shown again."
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
                ? "Indexes your pasted story + any uploaded files. The interview indexes its own answers."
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
