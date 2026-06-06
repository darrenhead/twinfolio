import { AlertCircle, CheckCircle2, FileText, Info } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { useTranslations } from "next-intl";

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
  const t = await getTranslations("adminSettings");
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
        title={t("keys.connectionsTitle")}
        description={t("keys.connectionsDescription")}
        defaultOpen
        action={<KeysInfo />}
      >
        <AdminKeys hasOpenRouter={hasOpenRouter} hasGemini={hasGemini} />
      </CollapsibleSection>

      <CollapsibleSection
        title={t("keys.retrievalTitle")}
        description={t("keys.retrievalDescription")}
        defaultOpen
      >
        <div className="space-y-4">
          <BackendField />

          {backend === "local" ? (
            <div className="space-y-3 border-t border-border pt-4">
              <StatusRow
                ok={local.chunks > 0}
                okLabel={t("keys.indexed")}
                badLabel={t("keys.notIndexed")}
                title={t("keys.localVectorIndexTitle")}
                detail={
                  local.chunks > 0
                    ? t("keys.localVectorIndexDetail", {
                        chunks: local.chunks,
                        kb: (local.bytes / 1024).toFixed(0),
                        source:
                          local.where === "blob"
                            ? "Vercel Blob"
                            : `${config.rag.contentDir}/.vectors.json`,
                        built: local.builtAt
                          ? t("keys.builtSuffix", { date: local.builtAt.slice(0, 10) })
                          : "",
                      })
                    : t("keys.localVectorIndexEmpty")
                }
              />
              <ReindexButton
                provisioned={provisioned}
                canIndex={hasOpenRouter}
                missingKeyHint={t("keys.missingOpenRouterKeyHint")}
              />
              <p className="text-muted-foreground/80 text-xs">
                {t("keys.imageCaptionNote")}
              </p>
            </div>
          ) : backend === "filesearch" ? (
            <div className="space-y-3 border-t border-border pt-4">
              <StatusRow
                ok={storeSet}
                okLabel={t("keys.set")}
                badLabel={t("keys.notProvisioned")}
                title={t("keys.fileSearchStoreTitle")}
                detail={storeSet ? storeName : t("keys.fileSearchStoreEmpty")}
              />
              <ReindexButton
                provisioned={provisioned}
                canIndex={hasGemini}
                missingKeyHint={t("keys.missingGeminiKeyHint")}
              />
              <RetrievalModelField />
            </div>
          ) : (
            <p className="text-muted-foreground border-t border-border pt-4 text-xs">
              {t("keys.retrievalOff")}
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
  const t = useTranslations("adminSettings");
  return (
    <Tooltip>
      <TooltipTrigger
        type="button"
        aria-label={t("keys.howKeysStoredLabel")}
        className="text-muted-foreground hover:text-foreground -m-1 rounded-md p-1 transition-colors"
      >
        <Info className="size-4" aria-hidden />
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-xs leading-relaxed">
        {t.rich("keys.howKeysStoredTooltip", {
          code: (chunks) => <code className="font-mono">{chunks}</code>,
        })}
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
