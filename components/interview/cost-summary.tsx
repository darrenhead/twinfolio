"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Database,
  Download,
  Loader2,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  enrichmentCost,
  formatUsd,
  liveSessionCost,
  RATES_LAST_VERIFIED,
} from "@/lib/interview/pricing";
import type {
  InterviewMode,
  LiveUsage,
  SaveResult,
  TranscriptEntry,
} from "@/lib/interview/types";

/**
 * The end-of-interview review: a captured transcript, an honest cost breakdown
 * (the Gemini Live session billed per-modality for voice; the one-time File
 * Search indexing cost to enrich the corpus), plus Save-to-corpus and a
 * transcript download. Rates come from the editable lib/interview/pricing table.
 */
export function CostSummary({
  mode,
  transcript,
  usage,
  liveModel,
  twinName,
  hasGemini,
  language = "",
  onRestart,
  onClose,
}: {
  mode: InterviewMode;
  transcript: TranscriptEntry[];
  usage: LiveUsage | null;
  liveModel: string;
  twinName: string;
  hasGemini: boolean;
  /** BCP-47 language the interview was conducted in (drives note language). */
  language?: string;
  onRestart: () => void;
  onClose: () => void;
}) {
  const [saving, setSaving] = React.useState(false);
  const [result, setResult] = React.useState<SaveResult | null>(null);

  const live = mode === "voice" ? liveSessionCost(usage, liveModel) : null;

  // Pre-save enrichment estimate from the raw transcript length. The distilled
  // doc is usually shorter, so this reads as an upper bound; once saved we show
  // the server's actual figure — but only when indexing ACTUALLY ran (no Gemini
  // key / an index failure means no embedding happened, so no charge).
  const transcriptChars = transcript.reduce((n, e) => n + e.text.length, 0);
  const preEnrich = enrichmentCost(transcriptChars);
  const indexed = result?.indexed ?? false;
  const enrichUsd = result ? (indexed ? (result.enrichmentUsd ?? 0) : 0) : preEnrich.usd;
  const enrichTokens = result ? (indexed ? (result.enrichmentTokens ?? 0) : 0) : preEnrich.tokens;

  const youTurns = transcript.filter((e) => e.role === "you").length;
  const canSave = transcript.length > 0 && youTurns > 0 && !result;

  const sessionTotal = (live?.totalUsd ?? 0) + enrichUsd;

  const save = React.useCallback(async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/interview/save", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ transcript, mode, language } satisfies {
          transcript: TranscriptEntry[];
          mode: InterviewMode;
          language: string;
        }),
      });
      const data = (await res.json().catch(() => null)) as SaveResult | null;
      if (!res.ok || !data?.ok) {
        toast.error(data?.error ?? "Couldn't save to your corpus.");
        return;
      }
      setResult(data);
      toast.success(
        data.indexed
          ? "Saved & indexed into your corpus."
          : "Distilled and saved — connect Gemini to index it.",
      );
    } catch {
      toast.error("Network error — couldn't save.");
    } finally {
      setSaving(false);
    }
  }, [transcript, mode, language]);

  const downloadTranscript = React.useCallback(() => {
    const md = transcriptToMarkdown(transcript, twinName);
    triggerDownload(md, "interview-transcript.md");
  }, [transcript, twinName]);

  const downloadDistilled = React.useCallback(() => {
    if (!result?.markdown) return;
    triggerDownload(result.markdown, result.file ? basename(result.file) : "interview-notes.md");
  }, [result]);

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 p-6">
      <header className="space-y-1 text-center">
        <h2 className="text-xl font-semibold tracking-tight">Interview complete</h2>
        <p className="text-muted-foreground text-sm">
          {youTurns > 0
            ? `Captured ${transcript.length} lines across the conversation.`
            : "No answers were captured this time."}
        </p>
      </header>

      {/* Cost breakdown */}
      <section className="border-border space-y-4 rounded-xl border p-5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">What this cost</h3>
          <span className="text-muted-foreground text-lg font-semibold tabular-nums">
            {formatUsd(sessionTotal)}
          </span>
        </div>

        {/* Live session (voice only) */}
        {mode === "voice" ? (
          <CostBlock
            title="The conversation (Gemini Live)"
            total={live?.totalUsd ?? 0}
            empty="No usage was reported for this session."
            lines={
              live?.lines.map((l) => ({
                label: l.label,
                detail: `${l.tokens.toLocaleString()} tokens`,
                usd: l.usd,
              })) ?? []
            }
          />
        ) : (
          <p className="text-muted-foreground text-xs leading-relaxed">
            The text interview runs on your OpenRouter chat model and is billed by OpenRouter at
            that model&rsquo;s per-token rate (typically a fraction of a cent for a short
            conversation).
          </p>
        )}

        {/* Enrichment (both modes) */}
        <CostBlock
          title="Saving to memory (embedding index)"
          total={enrichUsd}
          note={
            result
              ? indexed
                ? "Actual, from the distilled notes."
                : "Distilled but not indexed yet — no embedding charge."
              : "Estimated from the transcript — the distilled notes are usually shorter."
          }
          lines={[
            {
              label: "Embed + index the distilled notes",
              detail: `${enrichTokens.toLocaleString()} tokens · one-time`,
              usd: enrichUsd,
            },
            { label: "Storage + every future query", detail: "free", usd: 0 },
          ]}
        />

        <p className="text-muted-foreground/70 text-[11px]">
          Estimates only · rates last verified {RATES_LAST_VERIFIED} · audio tokens are billed
          higher than text.
        </p>
      </section>

      {/* Save result detail */}
      {result ? (
        <div
          className={cn(
            "flex items-start gap-3 rounded-xl border p-4 text-sm",
            result.indexed
              ? "border-primary/30 bg-primary/[0.04]"
              : "border-border bg-muted/30",
          )}
        >
          {result.indexed ? (
            <Check className="text-primary mt-0.5 size-4 shrink-0" aria-hidden />
          ) : (
            <AlertCircle className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden />
          )}
          <div className="min-w-0 space-y-1">
            <p className="font-medium">
              {result.indexed ? "Added to your twin's memory" : "Distilled and saved"}
            </p>
            <p className="text-muted-foreground break-words text-xs">
              {result.file ? (
                <>
                  Wrote <code className="font-mono">{result.file}</code>.{" "}
                </>
              ) : null}
              {result.note}
            </p>
            {result.markdown ? (
              <button
                type="button"
                onClick={downloadDistilled}
                className="text-primary inline-flex items-center gap-1 text-xs font-medium hover:underline"
              >
                <Download className="size-3.5" aria-hidden />
                Download the distilled notes
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-3">
        {canSave ? (
          <Button type="button" onClick={save} disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Distilling &amp; indexing…
              </>
            ) : (
              <>
                <Database className="size-4" aria-hidden />
                Save to corpus
              </>
            )}
          </Button>
        ) : null}

        <Button type="button" variant="outline" onClick={downloadTranscript}>
          <Download className="size-4" aria-hidden />
          Download transcript
        </Button>

        <Button type="button" variant="ghost" onClick={onRestart}>
          <RotateCcw className="size-4" aria-hidden />
          New interview
        </Button>

        <Button type="button" variant="ghost" onClick={onClose} className="ml-auto">
          Done
          <ArrowRight className="size-4" aria-hidden />
        </Button>
      </div>

      {!hasGemini && canSave ? (
        <p className="text-muted-foreground text-center text-xs">
          Saving distils your transcript into notes. Connect a Gemini key to also index them into
          File Search so your twin can recall them.
        </p>
      ) : null}
    </div>
  );
}

function CostBlock({
  title,
  total,
  lines,
  note,
  empty,
}: {
  title: string;
  total: number;
  lines: { label: string; detail: string; usd: number }[];
  note?: string;
  empty?: string;
}) {
  const visible = lines.filter((l) => l.usd > 0 || l.detail === "free");
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h4 className="text-foreground/90 text-xs font-semibold">{title}</h4>
        <span className="text-foreground/80 text-xs font-semibold tabular-nums">
          {formatUsd(total)}
        </span>
      </div>
      {visible.length === 0 ? (
        <p className="text-muted-foreground text-xs">{empty ?? "—"}</p>
      ) : (
        <ul className="space-y-1">
          {visible.map((l) => (
            <li key={l.label} className="flex items-baseline justify-between gap-3 text-xs">
              <span className="text-muted-foreground min-w-0 truncate">
                {l.label} <span className="text-muted-foreground/60">· {l.detail}</span>
              </span>
              <span className="text-foreground/80 shrink-0 tabular-nums">
                {l.usd > 0 ? formatUsd(l.usd) : "free"}
              </span>
            </li>
          ))}
        </ul>
      )}
      {note ? <p className="text-muted-foreground/70 text-[11px]">{note}</p> : null}
    </div>
  );
}

/** Client-side transcript → markdown (kept here so we don't import the
 *  server-only prompts module into a client component). */
function transcriptToMarkdown(transcript: TranscriptEntry[], twinName: string): string {
  const body = transcript
    .filter((e) => e.text.trim().length > 0)
    .map((e) => `**${e.role === "twin" ? twinName : "You"}:** ${e.text.trim()}`)
    .join("\n\n");
  return `# Interview transcript\n\n${body}\n`;
}

function triggerDownload(text: string, filename: string) {
  if (typeof window === "undefined") return;
  const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function basename(p: string): string {
  const parts = p.split(/[\\/]/);
  return parts[parts.length - 1] || p;
}
