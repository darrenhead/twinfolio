"use client";

import { CheckCircle2, XCircle, MessagesSquare, Database, FileText } from "lucide-react";

import type { StepProps } from "@/components/onboarding/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Corpus step — explains the two-key model and surfaces live readiness from
 * serverFlags. Read-only: the actual keys live in .env.local and the store is
 * provisioned via npm scripts. The "interview me" CTA is honestly gated on a
 * Gemini key being present.
 */
export function CorpusStep({ serverFlags }: StepProps) {
  const { hasOpenRouter, hasGemini, storeName, contentFiles } = serverFlags;
  const storeProvisioned = storeName.trim().length > 0;
  const canInterview = hasGemini && storeProvisioned;

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h2 className="text-xl font-semibold tracking-tight">Memory &amp; corpus</h2>
        <p className="text-sm text-muted-foreground">
          Your twin runs on two keys. It <strong className="font-medium text-foreground">talks</strong>{" "}
          through OpenRouter, and it <strong className="font-medium text-foreground">remembers</strong>{" "}
          through Gemini File Search — a managed, no-database store you can update live.
        </p>
      </header>

      {/* Two-key explainer */}
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2">
            <MessagesSquare className="size-4 text-muted-foreground" aria-hidden />
            <h3 className="text-sm font-medium">Talks — OpenRouter</h3>
          </div>
          <p className="text-xs text-muted-foreground">
            Routes chat to the model you choose next. Set{" "}
            <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">
              OPENROUTER_API_KEY
            </code>{" "}
            in <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">.env.local</code>.
          </p>
        </div>
        <div className="space-y-2 rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2">
            <Database className="size-4 text-muted-foreground" aria-hidden />
            <h3 className="text-sm font-medium">Remembers — Gemini File Search</h3>
          </div>
          <p className="text-xs text-muted-foreground">
            Powers retrieval over your story. Set{" "}
            <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">GEMINI_API_KEY</code>{" "}
            in <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">.env.local</code>.
          </p>
        </div>
      </section>

      {/* Status rows */}
      <section className="space-y-3">
        <h3 className="text-sm font-medium">Readiness</h3>
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
          <StatusRow
            ok={hasOpenRouter}
            label="OpenRouter API key"
            detail={hasOpenRouter ? "Set — your twin can talk." : "Not set — chat won't respond yet."}
          />
          <StatusRow
            ok={hasGemini}
            label="Gemini API key"
            detail={
              hasGemini
                ? "Set — retrieval is powered."
                : "Not set — add GEMINI_API_KEY to .env.local to enable memory."
            }
          />
          <StatusRow
            ok={storeProvisioned}
            label="File Search store"
            detail={storeProvisioned ? storeName : "Not provisioned"}
            mono={storeProvisioned}
          />
          <StatusRow
            ok={contentFiles > 0}
            label="Indexable content"
            detail={
              contentFiles > 0
                ? `${contentFiles} file${contentFiles === 1 ? "" : "s"} in content/`
                : "No files in content/ yet"
            }
          />
        </ul>
      </section>

      {/* Sync commands */}
      <section className="space-y-3">
        <h3 className="text-sm font-medium">Sync your corpus</h3>
        <p className="text-xs text-muted-foreground">
          Run these from your project root. Provision once, then ingest content any time — the store
          updates live, no redeploy needed.
        </p>
        <div className="space-y-2">
          <CommandRow
            command="npm run provision-store"
            note="Create the File Search store (once)"
          />
          <CommandRow
            command="npm run ingest <path>"
            note="Index a file or folder into the store"
          />
        </div>
      </section>

      {/* Interview CTA */}
      <section className="space-y-3 rounded-xl border border-dashed border-border bg-muted/30 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h3 className="flex items-center gap-2 text-sm font-medium">
              <MessagesSquare className="size-4 text-primary" aria-hidden />
              Interview me to build your corpus
            </h3>
            <p className="text-xs text-muted-foreground">
              Rather than writing files by hand, let the AI interview you — it asks about your work
              and turns your answers into corpus entries that grow your twin&rsquo;s memory.
            </p>
          </div>
          {canInterview ? (
            <Badge variant="secondary">Ready</Badge>
          ) : (
            <Badge variant="outline">Needs Gemini</Badge>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <Button type="button" disabled={!canInterview} className="w-fit">
            Start interview
          </Button>
          {!canInterview ? (
            <p className="text-xs text-muted-foreground">
              {hasGemini
                ? "Provision a File Search store first (npm run provision-store)."
                : "Add a Gemini API key to enable the interview."}
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}

function StatusRow({
  ok,
  label,
  detail,
  mono,
}: {
  ok: boolean;
  label: string;
  detail: string;
  mono?: boolean;
}) {
  return (
    <li className="flex items-center gap-3 bg-card px-4 py-3">
      {ok ? (
        <CheckCircle2 className="size-4 shrink-0 text-primary" aria-hidden />
      ) : (
        <XCircle className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{label}</span>
        <span
          className={cn(
            "block truncate text-xs text-muted-foreground",
            mono && "font-mono",
          )}
        >
          {detail}
        </span>
      </span>
    </li>
  );
}

function CommandRow({ command, note }: { command: string; note: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-border bg-muted/40 p-3 sm:flex-row sm:items-center sm:justify-between">
      <code className="flex items-center gap-2 font-mono text-xs text-foreground">
        <FileText className="size-3.5 text-muted-foreground" aria-hidden />
        {command}
      </code>
      <span className="text-xs text-muted-foreground">{note}</span>
    </div>
  );
}

export default CorpusStep;
