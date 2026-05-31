"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  CheckCircle2,
  XCircle,
  MessagesSquare,
  Database,
  FileText,
  Loader2,
  Sparkles,
} from "lucide-react";

import type { StepProps } from "@/components/onboarding/types";
import { KeyField } from "@/components/onboarding/key-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Corpus step — explains the two-key model, lets the owner paste their keys
 * in-UI (KeyField → Agent A), and provision the Gemini File Search store with
 * one click. Readiness reflects live serverFlags; everything degrades when a
 * key or the store is missing. The "Start interview" CTA is honestly gated on
 * a Gemini key + a provisioned store.
 */
export function CorpusStep({ serverFlags }: StepProps) {
  const router = useRouter();
  const { hasOpenRouter, hasGemini, storeName, contentFiles } = serverFlags;
  const storeProvisioned = storeName.trim().length > 0;
  const canInterview = hasGemini && storeProvisioned;

  const [provisioning, setProvisioning] = React.useState(false);

  // Re-read serverFlags from the server after a key save / provision so the
  // readiness rows + gating update without a full reload.
  const refresh = React.useCallback(() => {
    router.refresh();
  }, [router]);

  const provision = React.useCallback(async () => {
    setProvisioning(true);
    try {
      const res = await fetch("/api/corpus/provision", { method: "POST" });
      const data = (await res.json().catch(() => null)) as
        | { storeName?: string; indexed?: number; note?: string; message?: string; error?: string }
        | null;
      if (!res.ok) {
        toast.error(data?.message ?? data?.error ?? "Couldn't provision the store.");
        return;
      }
      toast.success(data?.storeName ? `Store ready — ${data.storeName}` : "Store ready", {
        description:
          data?.note ??
          (data?.indexed != null
            ? `Indexed ${data.indexed} file${data.indexed === 1 ? "" : "s"}.`
            : "Your File Search store is provisioned."),
      });
      refresh();
    } catch {
      toast.error("Network error — couldn't provision the store.");
    } finally {
      setProvisioning(false);
    }
  }, [refresh]);

  const startInterview = React.useCallback(() => {
    // The interview itself isn't built yet — route to the admin corpus area.
    if (typeof window !== "undefined") window.location.assign("/admin/corpus");
  }, []);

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

      {/* Two-key explainer — borderless, side by side. */}
      <section className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <MessagesSquare className="size-4 text-muted-foreground" aria-hidden />
            <h3 className="text-sm font-medium">Talks — OpenRouter</h3>
          </div>
          <p className="text-xs text-muted-foreground">
            Routes chat to the model you choose next. Powered by{" "}
            <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">
              OPENROUTER_API_KEY
            </code>
            .
          </p>
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Database className="size-4 text-muted-foreground" aria-hidden />
            <h3 className="text-sm font-medium">Remembers — Gemini File Search</h3>
          </div>
          <p className="text-xs text-muted-foreground">
            Powers retrieval over your story. Powered by{" "}
            <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">GEMINI_API_KEY</code>.
          </p>
        </div>
      </section>

      {/* Readiness + in-UI key entry. */}
      <section className="space-y-3 border-t border-border/50 pt-8">
        <div className="space-y-1">
          <h3 className="text-sm font-medium">Readiness</h3>
          <p className="text-xs text-muted-foreground">
            Paste a key to enable each capability — saved to your environment, never shown again.
          </p>
        </div>

        {/* Keys — owned by Agent A; each save re-reads serverFlags via refresh. */}
        <div className="space-y-2">
          <KeyField
            provider="openrouter"
            label="OpenRouter API key"
            present={hasOpenRouter}
            onSaved={refresh}
          />
          <KeyField
            provider="gemini"
            label="Gemini API key"
            present={hasGemini}
            onSaved={refresh}
          />
        </div>

        {/* Derived store/content readiness — borderless rows with subtle hover. */}
        <div className="-mx-2">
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
        </div>

        {/* Provision — show the action when we have a key but no store, and a
            confirmation once the store exists. */}
        {storeProvisioned ? (
          <div className="flex items-center gap-2 pt-1 text-sm text-muted-foreground">
            <CheckCircle2 className="size-4 text-primary" aria-hidden />
            <span>
              Store ready —{" "}
              <span className="font-mono text-xs text-foreground">{storeName}</span>
            </span>
          </div>
        ) : (
          <div className="space-y-1.5 pt-1">
            <Button
              type="button"
              size="sm"
              onClick={provision}
              disabled={!hasGemini || provisioning}
              className="w-fit"
            >
              {provisioning ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  Provisioning…
                </>
              ) : (
                <>
                  <Database className="size-4" aria-hidden />
                  Provision &amp; index
                </>
              )}
            </Button>
            <p className="text-xs text-muted-foreground">
              {hasGemini
                ? "Creates a Gemini File Search store and indexes your content/ folder."
                : "Add a Gemini API key above to provision a store."}
            </p>
          </div>
        )}
      </section>

      {/* Interview CTA — gated on Gemini + store. */}
      <section className="space-y-3 rounded-xl bg-muted/40 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h3 className="flex items-center gap-2 text-sm font-medium">
              <Sparkles className="size-4 text-primary" aria-hidden />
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
          <Button
            type="button"
            disabled={!canInterview}
            onClick={startInterview}
            className="w-fit"
          >
            <MessagesSquare className="size-4" aria-hidden />
            Start interview
          </Button>
          {!canInterview ? (
            <p className="text-xs text-muted-foreground">
              {hasGemini
                ? "Provision a File Search store first."
                : "Add a Gemini API key to enable the interview."}
            </p>
          ) : null}
        </div>
      </section>

      {/* CLI fallback — secondary, de-emphasised. */}
      <section className="space-y-3 border-t border-border/50 pt-8">
        <div className="space-y-1">
          <h3 className="text-sm font-medium">Or use the CLI</h3>
          <p className="text-xs text-muted-foreground">
            Prefer the terminal? Run these from your project root. Provision once, then ingest
            content any time — the store updates live, no redeploy needed.
          </p>
        </div>
        <div className="space-y-2">
          <CommandRow
            command="npm run provision-store"
            note="Create the File Search store (once)"
          />
          <CommandRow command="npm run ingest <path>" note="Index a file or folder into the store" />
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
    <div className="flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted/50">
      {ok ? (
        <CheckCircle2 className="size-4 shrink-0 text-primary" aria-hidden />
      ) : (
        <XCircle className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{label}</span>
        <span className={cn("block truncate text-xs text-muted-foreground", mono && "font-mono")}>
          {detail}
        </span>
      </span>
    </div>
  );
}

function CommandRow({ command, note }: { command: string; note: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg bg-muted/40 p-3 sm:flex-row sm:items-center sm:justify-between">
      <code className="flex items-center gap-2 font-mono text-xs text-foreground">
        <FileText className="size-3.5 text-muted-foreground" aria-hidden />
        {command}
      </code>
      <span className="text-xs text-muted-foreground">{note}</span>
    </div>
  );
}

export default CorpusStep;
