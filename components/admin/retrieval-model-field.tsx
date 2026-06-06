"use client";

import * as React from "react";
import { Check, Info, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { useConfigEditor } from "@/app/admin/_lib";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { fieldControlClass } from "@/components/onboarding/fields";
import { cn } from "@/lib/utils";

/**
 * Curated Gemini models for File Search retrieval. The "-latest" aliases are
 * deliberate — they auto-track Google's current model and won't 404 the way a
 * pinned id (e.g. gemini-2.5-flash) does when it's retired.
 */
const RETRIEVAL_MODELS = [
  { id: "gemini-flash-lite-latest", key: "flashLite" },
  { id: "gemini-flash-latest", key: "flash" },
  { id: "gemini-pro-latest", key: "pro" },
] as const;

const CUSTOM = "__custom__";

/**
 * Editable picker for `config.rag.retrievalModel` — the GEMINI model that runs
 * the File Search tool to fetch your corpus passages. This is intentionally
 * separate from the OpenRouter chat model: File Search is a Gemini feature, so
 * retrieval must use Gemini; the retrieved passages are then handed to whatever
 * OpenRouter model answers the visitor.
 */
export function RetrievalModelField() {
  const { config, setConfig, state, error, save } = useConfigEditor();
  const t = useTranslations("adminSettings");
  const [forceCustom, setForceCustom] = React.useState(false);
  const [dirty, setDirty] = React.useState(false);

  if (!config) {
    return <p className="text-muted-foreground text-sm">{t("retrievalModel.loading")}</p>;
  }

  const current = config.rag.retrievalModel ?? "";
  const isPreset = RETRIEVAL_MODELS.some((m) => m.id === current);
  const showCustom = forceCustom || (current !== "" && !isPreset);
  const selectValue = showCustom ? CUSTOM : isPreset ? current : "gemini-flash-lite-latest";
  const activeModel = RETRIEVAL_MODELS.find((m) => m.id === current);
  const activeHint = activeModel ? t(`retrievalModel.modelHints.${activeModel.key}`) : undefined;

  const setModel = (next: string) => {
    setConfig({ ...config, rag: { ...config.rag, retrievalModel: next } });
    setDirty(true);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1.5">
        <Label htmlFor="retrieval-model">{t("retrievalModel.label")}</Label>
        <Tooltip>
          <TooltipTrigger
            type="button"
            aria-label={t("retrievalModel.separateModelLabel")}
            className="text-muted-foreground hover:text-foreground -m-1 rounded-md p-1 transition-colors"
          >
            <Info className="size-3.5" aria-hidden />
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-xs leading-relaxed">
            {t("retrievalModel.separateModelTooltip")}
          </TooltipContent>
        </Tooltip>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <select
          id="retrieval-model"
          value={selectValue}
          onChange={(e) => {
            const v = e.target.value;
            if (v === CUSTOM) {
              setForceCustom(true);
            } else {
              setForceCustom(false);
              setModel(v);
            }
          }}
          className={cn(fieldControlClass, "h-11 sm:max-w-xs")}
        >
          {RETRIEVAL_MODELS.map((m) => (
            <option key={m.id} value={m.id}>
              {t(`retrievalModel.modelLabels.${m.key}`)}
            </option>
          ))}
          <option value={CUSTOM}>{t("retrievalModel.custom")}</option>
        </select>

        {showCustom ? (
          <input
            type="text"
            value={current}
            onChange={(e) => setModel(e.target.value)}
            placeholder={t("retrievalModel.customPlaceholder")}
            spellCheck={false}
            className={cn(fieldControlClass, "h-11 font-mono text-xs sm:flex-1")}
          />
        ) : null}

        <Button
          type="button"
          onClick={async () => {
            const ok = await save();
            if (ok) setDirty(false);
          }}
          disabled={!dirty || state === "saving"}
          className="shrink-0"
        >
          {state === "saving" ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden />
              {t("retrievalModel.saving")}
            </>
          ) : state === "saved" && !dirty ? (
            <>
              <Check className="size-4" aria-hidden />
              {t("retrievalModel.saved")}
            </>
          ) : (
            t("retrievalModel.save")
          )}
        </Button>
      </div>

      {!showCustom && activeHint ? (
        <p className="text-muted-foreground/80 flex flex-wrap items-center gap-1 text-xs">
          <span>{activeHint}</span>
          <Tooltip>
            <TooltipTrigger
              type="button"
              aria-label={t("retrievalModel.latestAliasLabel")}
              className="hover:text-foreground -m-1 rounded-md p-1 transition-colors"
            >
              <Info className="size-3.5" aria-hidden />
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-xs leading-relaxed">
              {t.rich("retrievalModel.latestAliasTooltip", {
                code: (chunks) => <code className="font-mono">{chunks}</code>,
              })}
            </TooltipContent>
          </Tooltip>
        </p>
      ) : null}
      {state === "error" && error ? <p className="text-destructive text-xs">{error}</p> : null}
    </div>
  );
}
