import { AlertCircle, CheckCircle2, FileText, KeyRound } from "lucide-react";

import { config } from "@/lib/config";
import { resolveGeminiApiKey } from "@/lib/rag/types";
import { vectorsStatus } from "@/lib/rag/vectors-file";
import { CollapsibleSection } from "@/components/admin/collapsible-section";
import { AdminKeys } from "@/components/admin/admin-keys";
import { BackendField } from "@/components/admin/backend-field";
import { RetrievalModelField } from "@/components/admin/retrieval-model-field";
import { ReindexButton } from "@/components/admin/reindex-button";
import { Badge } from "@/components/ui/badge";

export const runtime = "nodejs";

export default async function SettingsPage() {
  const hasGemini = Boolean(resolveGeminiApiKey());
  const hasOpenRouter = Boolean(process.env.OPENROUTER_API_KEY);
  const backend = config.rag.backend;
  const storeName = config.rag.storeName.trim();
  const storeSet = storeName.length > 0;
  const local =
    backend === "local"
      ? await vectorsStatus()
      : { chunks: 0, bytes: 0, builtAt: null, where: "none" as const };
  const provisioned = backend === "local" ? local.chunks > 0 : storeSet;

  return (
    <>
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          The keys and retrieval engine your twin runs on — the prerequisites that power chat and
          memory.
        </p>
      </header>

      <div className="space-y-6">
        <CollapsibleSection
          title="Connections"
          description="API keys your twin needs: OpenRouter for chat, Gemini for memory (File Search + embeddings)."
          defaultOpen
        >
          <div className="space-y-4">
            <div className="text-muted-foreground flex items-start gap-3 rounded-md border border-border bg-muted/30 px-4 py-3 text-sm">
              <KeyRound className="text-primary mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                Saved to <code className="font-mono">.env.local</code> in dev (host env vars in
                production). Use Disconnect to revoke a key. Your twin still runs with no keys — it
                falls back to a demo reply and persona-only answers.
              </span>
            </div>
            <AdminKeys hasOpenRouter={hasOpenRouter} hasGemini={hasGemini} />
          </div>
        </CollapsibleSection>

        <CollapsibleSection
          title="Retrieval"
          description="How your twin recalls your corpus at chat time."
          defaultOpen
        >
          <div className="space-y-4">
            <BackendField />

            {backend === "local" ? (
              <div className="space-y-3 border-t border-border pt-4">
                <StatusRow
                  ok={local.chunks > 0}
                  okLabel="Indexed"
                  badLabel="Not indexed"
                  title="Local vector index"
                  detail={
                    local.chunks > 0
                      ? `${local.chunks} chunks · ${(local.bytes / 1024).toFixed(0)} KB · ${
                          local.where === "blob" ? "Vercel Blob" : `${config.rag.contentDir}/.vectors.json`
                        }${local.builtAt ? ` · built ${local.builtAt.slice(0, 10)}` : ""}`
                      : "Add files in Corpus, then index to build the vectors file."
                  }
                />
                <ReindexButton provisioned={provisioned} hasGemini={hasGemini} />
                <p className="text-muted-foreground/80 text-xs">
                  Sub-1s retrieval, no database.{" "}
                  {local.where === "blob"
                    ? "Re-index updates Vercel Blob live — no redeploy needed."
                    : "Commit content/.vectors.json so it ships with your deploy (or add Vercel Blob to update without redeploying)."}
                </p>
              </div>
            ) : backend === "filesearch" ? (
              <div className="space-y-3 border-t border-border pt-4">
                <StatusRow
                  ok={storeSet}
                  okLabel="Set"
                  badLabel="Not provisioned"
                  title="File Search store"
                  detail={storeSet ? storeName : "Index below (or run provision-store) to create + populate the store."}
                />
                <ReindexButton provisioned={provisioned} hasGemini={hasGemini} />
                <RetrievalModelField />
              </div>
            ) : (
              <p className="text-muted-foreground border-t border-border pt-4 text-xs">
                Retrieval is off — the twin answers from its persona only.
              </p>
            )}
          </div>
        </CollapsibleSection>
      </div>
    </>
  );
}

function StatusRow({
  ok,
  okLabel,
  badLabel,
  title,
  detail,
}: {
  ok: boolean;
  okLabel: string;
  badLabel: string;
  title: string;
  detail: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-md border border-border px-4 py-3">
      <span className="text-muted-foreground mt-0.5">
        <FileText className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">{title}</span>
          {ok ? (
            <Badge variant="secondary" className="gap-1">
              <CheckCircle2 className="size-3 text-green-600" />
              {okLabel}
            </Badge>
          ) : (
            <Badge variant="outline" className="gap-1">
              <AlertCircle className="size-3" />
              {badLabel}
            </Badge>
          )}
        </div>
        <p className="text-muted-foreground mt-0.5 break-words text-xs">{detail}</p>
      </div>
    </div>
  );
}
