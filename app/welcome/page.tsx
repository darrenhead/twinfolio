import { readdirSync } from "node:fs";
import { join } from "node:path";

import { getConfigStore } from "@/lib/config/get-store";
import { resolveGeminiApiKey } from "@/lib/rag/types";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";
import { SkipToDemo } from "@/components/onboarding/skip-to-demo";
import type { ServerFlags } from "@/components/onboarding/types";

export const runtime = "nodejs";

/** Count indexable corpus files in `dir` (relative to cwd). Never throws → 0. */
function countContentFiles(dir: string): number {
  try {
    const entries = readdirSync(join(process.cwd(), dir), { withFileTypes: true });
    return entries.filter((e) => e.isFile() && /\.(md|mdx|txt|pdf)$/i.test(e.name)).length;
  } catch {
    return 0;
  }
}

export default async function WelcomePage() {
  const store = getConfigStore();
  const initialConfig = await store.readConfig();

  const flags: ServerFlags = {
    hasGemini: Boolean(resolveGeminiApiKey()),
    hasOpenRouter: Boolean(process.env.OPENROUTER_API_KEY),
    storeName: initialConfig.rag.storeName,
    contentFiles: countContentFiles(initialConfig.rag.contentDir),
    storeLabel: store.label,
  };

  return (
    <>
      <div className="flex justify-end px-4 pt-4 sm:px-6">
        <SkipToDemo />
      </div>
      <OnboardingWizard initialConfig={initialConfig} serverFlags={flags} />
    </>
  );
}
