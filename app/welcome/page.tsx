import { readdirSync } from "node:fs";
import { join } from "node:path";

import { getConfigStore } from "@/lib/config/get-store";
import { adminTokenConfigured } from "@/lib/auth/admin";
import { resolveGeminiApiKey } from "@/lib/rag/types";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";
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
    ragBackend: initialConfig.rag.backend,
    hasAdminToken: adminTokenConfigured(),
  };

  // The "Explore the demo instead" escape lives inside the wizard header now
  // (it added height here and forced a page scrollbar).
  return <OnboardingWizard initialConfig={initialConfig} serverFlags={flags} />;
}
