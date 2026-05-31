import type { TwinfolioConfig } from "@/lib/config/schema";
import type { ThemePayload } from "@/lib/theme/schema";

export type ServerFlags = {
  hasGemini: boolean; // a Gemini key is set (resolveGeminiApiKey())
  hasOpenRouter: boolean; // OPENROUTER_API_KEY is set
  storeName: string; // config.rag.storeName ("" if not provisioned)
  contentFiles: number; // count of indexable files in content/
  storeLabel: string; // ConfigStore label ("Local files" / "GitHub: …")
};

export type StepProps = {
  draft: TwinfolioConfig;
  update: <K extends keyof TwinfolioConfig>(section: K, patch: Partial<TwinfolioConfig[K]>) => void;
  themePayload: ThemePayload | null; // chosen theme (null = keep current)
  setThemePayload: (p: ThemePayload) => void;
  serverFlags: ServerFlags;
};

export type StepId = "identity" | "brand" | "corpus" | "models" | "usage" | "review";
