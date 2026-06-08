import { readdirSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";

import { getConfigStore } from "@/lib/config/get-store";
import { adminTokenConfigured } from "@/lib/auth/admin";
import { resolveGeminiApiKey } from "@/lib/rag/types";
import { isCorpusExt } from "@/lib/rag/corpus-formats";
import { SAMPLE_SENTINEL } from "@/lib/rag/example-corpus";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";
import type { ServerFlags } from "@/components/onboarding/types";

export const runtime = "nodejs";

/**
 * List the owner's indexable corpus files in `dir`, EXCLUDING the shipped DEMO
 * samples (sentinel-marked) — so a fresh setup shows only what the owner added,
 * not Dr. Lena's example docs. Never throws → []. Sorted by name.
 */
function listContentFiles(dir: string): { name: string; ext: string }[] {
  try {
    const base = join(process.cwd(), dir);
    return readdirSync(base, { withFileTypes: true })
      .filter((e) => {
        if (!e.isFile() || e.name.startsWith(".") || !isCorpusExt(e.name)) return false;
        // Drop demo samples: the sentinel only lives in shipped text files.
        if (/\.(md|mdx|txt)$/i.test(e.name)) {
          try {
            if (readFileSync(join(base, e.name), "utf8").includes(SAMPLE_SENTINEL)) return false;
          } catch {
            /* unreadable — keep it listed */
          }
        }
        return true;
      })
      .map((e) => ({ name: e.name, ext: extname(e.name).toLowerCase() }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}

export default async function WelcomePage() {
  const store = getConfigStore();
  const initialConfig = await store.readConfig();

  const contentList = listContentFiles(initialConfig.rag.contentDir);
  const flags: ServerFlags = {
    hasGemini: Boolean(resolveGeminiApiKey()),
    hasOpenRouter: Boolean(process.env.OPENROUTER_API_KEY),
    storeName: initialConfig.rag.storeName,
    contentFiles: contentList.length,
    contentList,
    storeLabel: store.label,
    ragBackend: initialConfig.rag.backend,
    hasAdminToken: adminTokenConfigured(),
  };

  // The "Explore the demo instead" escape lives inside the wizard header now
  // (it added height here and forced a page scrollbar).
  return <OnboardingWizard initialConfig={initialConfig} serverFlags={flags} />;
}
