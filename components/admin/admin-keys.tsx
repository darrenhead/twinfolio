"use client";

import { useRouter } from "next/navigation";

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
  const refresh = () => router.refresh();
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <KeyField
          provider="openrouter"
          label="OpenRouter API key"
          present={hasOpenRouter}
          onSaved={refresh}
        />
        <Powers tone="required" label="Required" items={["Chat", "Interview", "Memory"]} />
      </div>

      <div className="space-y-2">
        <KeyField provider="gemini" label="Gemini API key" present={hasGemini} onSaved={refresh} />
        <Powers tone="optional" label="Optional" items={["File Search", "Voice interview"]} />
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
      <span className="text-muted-foreground text-xs">powers</span>
      {items.map((item) => (
        <Badge key={item} variant="secondary" className="font-normal">
          {item}
        </Badge>
      ))}
    </div>
  );
}
