import { AlertCircle, CheckCircle2, FileText, Info } from "lucide-react";

import { config } from "@/lib/config";
import { resolveGeminiApiKey } from "@/lib/rag/types";
import { vectorsStatus } from "@/lib/rag/vectors-file";
import { CollapsibleSection } from "@/components/admin/collapsible-section";
import { AdminKeys } from "@/components/admin/admin-keys";
import { BackendField } from "@/components/admin/backend-field";
import { RetrievalModelField } from "@/components/admin/retrieval-model-field";
import { ReindexButton } from "@/components/admin/reindex-button";
import { ShowSourcesField } from "@/components/admin/show-sources-field";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export const runtime = "nodejs";

/** Settings → Keys & retrieval tab: the API keys + retrieval engine the twin runs on. */
export default async function SettingsKeysPage() {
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
    <div className="space-y-6">
      <CollapsibleSection
        title="Connections"
        description="The API keys your twin runs on."
        defaultOpen
        action={<KeysInfo />}
      >
        <AdminKeys hasOpenRouter={hasOpenRouter} hasGemini={hasGemini} />
      </CollapsibleSection>

      <CollapsibleSection
        title="Retrieval"
        description="How your twin recalls your knowledge at chat time."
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
                    : "Add files under Knowledge, then index to build the vectors file."
                }
              />
              <ReindexButton
                provisioned={provisioned}
                canIndex={hasOpenRouter}
                missingKeyHint="Add an OpenRouter key (in Connections above) to build the retrieval index."
              />
              <p className="text-muted-foreground/80 text-xs">
                Images index by AI caption here — an approximation. For true image embeddings, switch
                the backend above to File Search.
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
              <ReindexButton
                provisioned={provisioned}
                canIndex={hasGemini}
                missingKeyHint="Add a Gemini key (in Connections above) to build the File Search store."
              />
              <RetrievalModelField />
            </div>
          ) : (
            <p className="text-muted-foreground border-t border-border pt-4 text-xs">
              Retrieval is off — the twin answers from its persona only.
            </p>
          )}

          <ShowSourcesField />
        </div>
      </CollapsibleSection>
    </div>
  );
}

/** Terse degrade-mode + storage note, tucked behind an info affordance. */
function KeysInfo() {
  return (
    <Tooltip>
      <TooltipTrigger
        type="button"
        aria-label="How keys are stored"
        className="text-muted-foreground hover:text-foreground -m-1 rounded-md p-1 transition-colors"
        onClick={(e) => e.stopPropagation()}
      >
        <Info className="size-4" aria-hidden />
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-xs leading-relaxed">
        Saved to <code className="font-mono">.env.local</code> in dev (host env vars in
        production). Disconnect revokes a key. With no keys, the twin still runs — a demo reply
        plus persona-only answers.
      </TooltipContent>
    </Tooltip>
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
