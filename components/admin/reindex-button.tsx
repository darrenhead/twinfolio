"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Database, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * Rebuilds the retrieval index from the current corpus — builds content/.vectors
 * for the local backend (OpenRouter embeddings), or (re)populates the Gemini File
 * Search store. The required key differs by backend, so the caller passes
 * `canIndex` (key present?) + a `missingKeyHint` for the disabled state.
 */
export function ReindexButton({
  provisioned,
  canIndex,
  missingKeyHint,
}: {
  provisioned: boolean;
  canIndex: boolean;
  missingKeyHint: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  const reindex = React.useCallback(async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/corpus/provision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = (await res.json().catch(() => null)) as
        | { indexed?: number; reused?: boolean; message?: string; error?: string }
        | null;
      if (!res.ok) {
        toast.error(data?.message ?? data?.error ?? "Couldn't index.");
        return;
      }
      toast.success(data?.reused ? "Re-indexed your corpus" : "Built a fresh index", {
        description: data?.indexed != null ? `${data.indexed} item${data.indexed === 1 ? "" : "s"}.` : undefined,
      });
      router.refresh();
    } catch {
      toast.error("Network error — couldn't index.");
    } finally {
      setBusy(false);
    }
  }, [router]);

  if (!canIndex) {
    return <p className="text-muted-foreground text-xs">{missingKeyHint}</p>;
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button type="button" size="sm" onClick={() => void reindex()} disabled={busy}>
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Database className="size-4" aria-hidden />}
        {busy ? "Indexing…" : provisioned ? "Re-index" : "Index now"}
      </Button>
      <p className="text-muted-foreground text-xs">
        {provisioned ? "Rebuilds the index from your current corpus." : "Builds the index for the first time."}
      </p>
    </div>
  );
}
