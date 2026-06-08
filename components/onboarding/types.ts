import type { TwinfolioConfig } from "@/lib/config/schema";
import type { ThemePayload } from "@/lib/theme/schema";
import type { InterviewMode } from "@/lib/interview/types";

export type ServerFlags = {
  hasGemini: boolean; // a Gemini key is set (resolveGeminiApiKey())
  hasOpenRouter: boolean; // OPENROUTER_API_KEY is set
  storeName: string; // config.rag.storeName ("" if not provisioned)
  contentFiles: number; // count of the owner's indexable files (excludes demo samples)
  contentList: { name: string; ext: string }[]; // the owner's corpus files (excludes demo samples)
  storeLabel: string; // ConfigStore label ("Local files" / "GitHub: …")
  ragBackend: TwinfolioConfig["rag"]["backend"]; // "local" | "filesearch" | "none"
  hasAdminToken: boolean; // ADMIN_TOKEN is set (admin gated in prod)
};

export type StepProps = {
  draft: TwinfolioConfig;
  update: <K extends keyof TwinfolioConfig>(section: K, patch: Partial<TwinfolioConfig[K]>) => void;
  themePayload: ThemePayload | null; // chosen theme (null = keep current)
  setThemePayload: (p: ThemePayload) => void;
  serverFlags: ServerFlags;
  /** Persona fields the owner has explicitly edited — auto-derivation (from
   *  name + role) never overwrites a touched field. */
  touched: ReadonlySet<string>;
  markTouched: (key: string) => void;
  /** Launch the in-place interview overlay (kept inside the onboarding chrome). */
  startInterview: (mode: InterviewMode) => void;
};

export type StepId = "identity" | "brand" | "corpus" | "models" | "usage" | "review" | "golive";
