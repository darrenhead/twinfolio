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
import { Switch } from "@/components/ui/switch";
import type {
  InterviewMode,
  LiveUsage,
  ProfileField,
  ProjectScope,
  RoutePlan,
  RouteTarget,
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
  projectScope,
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
  /** When set, the interview was scoped to one project — the save target is
   *  pre-set to it and the classify dry-run is skipped (the target is known). */
  projectScope?: ProjectScope;
  onRestart: () => void;
  onClose: () => void;
}) {
  const [saving, setSaving] = React.useState(false);
  const [result, setResult] = React.useState<SaveResult | null>(null);

  // Routing: where these notes will be saved. The server classifies on mount
  // (suggest), and the owner can override here (confirm) before saving.
  // `sel` is "profile" | `project:<slug>` | "new". A project-scoped interview
  // pre-selects that project (and skips the classify dry-run below — the target
  // is already known, so there's nothing to suggest).
  const [plan, setPlan] = React.useState<RoutePlan | null>(null);
  const [sel, setSel] = React.useState<string>(
    projectScope ? `project:${projectScope.slug}` : "profile",
  );
  const [newName, setNewName] = React.useState("");
  const plannedRef = React.useRef(false);
  // Which suggested identity updates the owner has left enabled (default: all on
  // — conservative suggestions the owner confirms by saving, or unchecks to veto).
  const [approved, setApproved] = React.useState<ReadonlySet<ProfileField>>(() => new Set());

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

  // Classify once on mount (suggest): ask the server where this belongs, then
  // preselect it. Cheap (no distill); failures just leave the default "profile".
  // Skipped entirely when the interview was project-scoped — the target is
  // already known, so there's nothing to classify or suggest.
  React.useEffect(() => {
    if (projectScope || !canSave || plannedRef.current) return;
    plannedRef.current = true;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/interview/save", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ transcript, mode, language, dryRun: true }),
        });
        const data = (await res.json().catch(() => null)) as RoutePlan | null;
        if (cancelled || !data?.ok) return;
        setPlan(data);
        setApproved(new Set(data.profileSuggestions.map((x) => x.field)));
        const s = data.suggestion;
        if (s.kind === "project") setSel(`project:${s.slug}`);
        else if (s.kind === "new-project") {
          setSel("new");
          setNewName(s.name);
        } else setSel("profile");
      } catch {
        /* leave the default profile selection */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectScope, canSave, transcript, mode, language]);

  /** The destination the owner has chosen in the selector. A project-scoped
   *  interview always saves to that project — the selector is locked to it. */
  const selectedTarget = React.useCallback((): RouteTarget => {
    if (projectScope) return { kind: "project", slug: projectScope.slug };
    if (sel === "new") {
      const name = newName.trim();
      return name ? { kind: "new-project", name } : { kind: "profile" };
    }
    if (sel.startsWith("project:")) return { kind: "project", slug: sel.slice("project:".length) };
    return { kind: "profile" };
  }, [projectScope, sel, newName]);

  const save = React.useCallback(async () => {
    // Fold the still-enabled identity suggestions into an applyProfile patch.
    const applyProfile: { role?: string; shortBio?: string } = {};
    for (const s of plan?.profileSuggestions ?? []) {
      if (approved.has(s.field)) applyProfile[s.field] = s.suggested;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/interview/save", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          transcript,
          mode,
          language,
          target: selectedTarget(),
          applyProfile,
          // When scoped, the server pre-sets the target to this project and
          // skips classification (defense-in-depth — target is already scoped).
          ...(projectScope ? { projectScope } : {}),
        }),
      });
      const data = (await res.json().catch(() => null)) as SaveResult | null;
      if (!res.ok || !data?.ok) {
        toast.error(data?.error ?? "Couldn't save to your twin's memory.");
        return;
      }
      setResult(data);
      toast.success(
        data.indexed
          ? "Saved to your twin's memory."
          : "Saved — add a Gemini key so your twin can use it.",
      );
    } catch {
      toast.error("Network error — couldn't save.");
    } finally {
      setSaving(false);
    }
  }, [transcript, mode, language, selectedTarget, plan, approved, projectScope]);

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
          title="Saving to memory"
          total={enrichUsd}
          note={
            result
              ? indexed
                ? "Actual cost, from your saved notes."
                : "Saved, not added to memory yet — no charge."
              : "Estimated from the conversation — usually a bit less once saved."
          }
          lines={[
            {
              label: "Add your notes to memory",
              detail: `${enrichTokens.toLocaleString()} tokens · one-time`,
              usd: enrichUsd,
            },
            { label: "Storage + every future question", detail: "free", usd: 0 },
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
              {result.indexed ? "Added to your twin's memory" : "Saved"}
            </p>
            <p className="text-muted-foreground break-words text-xs">
              {result.indexed
                ? "Your twin will draw on this in future conversations."
                : result.note}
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

      {/* Where to save. A project-scoped interview is locked to its project (the
          scope was chosen up front); otherwise the twin suggests a target the
          owner can override before saving. */}
      {!result && canSave && projectScope ? (
        <div className="border-border space-y-1 rounded-xl border p-4">
          <p className="text-sm font-medium">Add this to</p>
          <p className="text-muted-foreground text-sm">
            Project · <span className="text-foreground font-medium">{projectScope.name}</span>
          </p>
          <p className="text-muted-foreground text-xs">
            This interview was about {projectScope.name}, so it saves to that project.
          </p>
        </div>
      ) : null}

      {/* Where to save — suggested by the twin, overridable before you save. */}
      {!result && canSave && !projectScope ? (
        <div className="border-border space-y-2 rounded-xl border p-4">
          <label htmlFor="save-target" className="text-sm font-medium">
            Add this to
          </label>
          <select
            id="save-target"
            value={sel}
            onChange={(e) => setSel(e.target.value)}
            disabled={saving}
            className="border-input bg-background focus-visible:ring-ring/40 w-full rounded-lg border px-3 py-2 text-sm outline-none focus-visible:ring-2 disabled:opacity-60"
          >
            <option value="profile">My profile — general about-me</option>
            {plan?.projects.map((p) => (
              <option key={p.slug} value={`project:${p.slug}`}>
                Project · {p.name}
              </option>
            ))}
            <option value="new">+ New project…</option>
          </select>
          {sel === "new" ? (
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              disabled={saving}
              placeholder="Project name (e.g. Twinfolio)"
              className="border-input bg-background focus-visible:ring-ring/40 w-full rounded-lg border px-3 py-2 text-sm outline-none focus-visible:ring-2 disabled:opacity-60"
            />
          ) : null}
          <p className="text-muted-foreground text-xs">
            {plan
              ? "Suggested for you — change it if this was about something else."
              : "Finding the best place for this…"}
          </p>
        </div>
      ) : null}

      {/* Optional identity updates the interview suggested — confirm or veto. */}
      {!result && canSave && plan && plan.profileSuggestions.length > 0 ? (
        <div className="border-border space-y-3 rounded-xl border p-4">
          <div className="space-y-0.5">
            <p className="text-sm font-medium">Update your profile?</p>
            <p className="text-muted-foreground text-xs">
              This interview suggests these identity changes. Leave on to apply when you save.
            </p>
          </div>
          {plan.profileSuggestions.map((s) => (
            <div key={s.field} className="flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-0.5 text-sm">
                <p className="font-medium">{s.label}</p>
                {s.current ? (
                  <p className="text-muted-foreground text-xs">
                    <span className="line-through">{s.current}</span> → {s.suggested}
                  </p>
                ) : (
                  <p className="text-muted-foreground text-xs">{s.suggested}</p>
                )}
              </div>
              <Switch
                checked={approved.has(s.field)}
                onCheckedChange={(on) =>
                  setApproved((prev) => {
                    const next = new Set(prev);
                    if (on) next.add(s.field);
                    else next.delete(s.field);
                    return next;
                  })
                }
                disabled={saving}
                aria-label={`Apply ${s.label} update`}
              />
            </div>
          ))}
        </div>
      ) : null}

      {/* Actions. Before saving, the only ways out are Save or an explicit
          Discard — so "start another" / "done" can never silently drop the
          conversation. After saving, navigation is safe. */}
      <div className="flex flex-wrap items-center gap-3">
        {result ? (
          <>
            <Button type="button" variant="outline" onClick={onRestart}>
              <RotateCcw className="size-4" aria-hidden />
              Start another
            </Button>
            <Button type="button" variant="ghost" onClick={downloadTranscript}>
              <Download className="size-4" aria-hidden />
              Download transcript
            </Button>
            <Button type="button" onClick={onClose} className="ml-auto">
              Done
              <ArrowRight className="size-4" aria-hidden />
            </Button>
          </>
        ) : canSave ? (
          <>
            <Button
              type="button"
              onClick={save}
              disabled={saving || (sel === "new" && !newName.trim())}
            >
              {saving ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  Saving…
                </>
              ) : (
                <>
                  <Database className="size-4" aria-hidden />
                  Save to memory
                </>
              )}
            </Button>
            <Button type="button" variant="outline" onClick={downloadTranscript} disabled={saving}>
              <Download className="size-4" aria-hidden />
              Download transcript
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              disabled={saving}
              className="text-muted-foreground ml-auto"
            >
              Discard
            </Button>
          </>
        ) : (
          <>
            {transcript.length > 0 ? (
              <Button type="button" variant="outline" onClick={downloadTranscript}>
                <Download className="size-4" aria-hidden />
                Download transcript
              </Button>
            ) : null}
            <Button type="button" variant="ghost" onClick={onClose} className="ml-auto">
              Close
              <ArrowRight className="size-4" aria-hidden />
            </Button>
          </>
        )}
      </div>

      {!hasGemini && canSave ? (
        <p className="text-muted-foreground text-center text-xs">
          Saving turns this conversation into notes for your twin. Add a Gemini key so it can recall
          them in chat too.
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
