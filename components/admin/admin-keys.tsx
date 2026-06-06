"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { KeyField } from "@/components/onboarding/key-field";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/**
 * API key management for the admin — the same KeyField used in onboarding
 * (paste → Test → Save) plus Disconnect to revoke a key. Each action refreshes
 * the page so the Connected/Missing status reflects the new state.
 *
 * Each key carries a compact "what it powers" pill cluster so the role of each
 * key is scannable at a glance — OpenRouter is required (chat/interview/memory),
 * Gemini is optional (only File Search retrieval + voice interview).
 */
export function AdminKeys({
  hasOpenRouter,
  hasGemini,
}: {
  hasOpenRouter: boolean;
  hasGemini: boolean;
}) {
  const router = useRouter();
  const t = useTranslations("adminSettings");
  const refresh = () => router.refresh();
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <KeyField
          provider="openrouter"
          label={t("keys.openRouterKeyLabel")}
          present={hasOpenRouter}
          onSaved={refresh}
        />
        <Powers
          tone="required"
          label={t("keys.required")}
          items={[t("keys.capabilities.chat"), t("keys.capabilities.interview"), t("keys.capabilities.memory")]}
        />
      </div>

      <div className="space-y-2">
        <KeyField provider="gemini" label={t("keys.geminiKeyLabel")} present={hasGemini} onSaved={refresh} />
        <Powers
          tone="optional"
          label={t("keys.optional")}
          items={[t("keys.capabilities.fileSearch"), t("keys.capabilities.voiceInterview")]}
        />
      </div>
    </div>
  );
}

/** Inline "required/optional · powers X, Y, Z" pill cluster beneath a key row. */
function Powers({
  tone,
  label,
  items,
}: {
  tone: "required" | "optional";
  label: string;
  items: string[];
}) {
  const t = useTranslations("adminSettings");
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge
        variant="outline"
        className={cn(
          "font-medium",
          tone === "required"
            ? "border-primary/30 text-primary"
            : "text-muted-foreground",
        )}
      >
        {label}
      </Badge>
      <span className="text-muted-foreground text-xs">{t("keys.powers")}</span>
      {items.map((item) => (
        <Badge key={item} variant="secondary" className="font-normal">
          {item}
        </Badge>
      ))}
    </div>
  );
}
