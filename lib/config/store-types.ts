import type { TwinfolioConfig } from "./schema";

/**
 * A ConfigStore persists the editable config + theme. The /admin Studio writes
 * through this interface; the implementation is chosen by env (CONFIG_STORE):
 *   - FileConfigStore   (local dev): writes repo files directly.
 *   - GitHubConfigStore (deployed):  commits via the GitHub API (no database).
 *   - (future) SupabaseConfigStore for a hosted SaaS.
 */
export interface ConfigStore {
  /** Current config (twinfolio.json merged over defaults). */
  readConfig(): Promise<TwinfolioConfig>;
  /** Persist the full config to twinfolio.json. */
  writeConfig(next: TwinfolioConfig): Promise<void>;
  /** Persist theme token blocks to app/theme.css. */
  writeThemeCss(css: string): Promise<void>;
  /** Current app/theme.css contents (so the Theme Studio can load the live theme). */
  readThemeCss(): Promise<string>;
  /** Label for the UI ("Local files" / "GitHub: owner/repo"). */
  readonly label: string;
}
