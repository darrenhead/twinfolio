"use client";

import { useRouter } from "next/navigation";

import { KeyField } from "@/components/onboarding/key-field";

/**
 * API key management for the admin — the same KeyField used in onboarding
 * (paste → Test → Save) plus Disconnect to revoke a key. Each action refreshes
 * the page so the Connected/Missing status reflects the new state.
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
    <div className="space-y-3">
      <KeyField
        provider="openrouter"
        label="OpenRouter API key"
        present={hasOpenRouter}
        onSaved={refresh}
      />
      <KeyField provider="gemini" label="Gemini API key" present={hasGemini} onSaved={refresh} />
    </div>
  );
}
