import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CONFIG_PATH, LOCAL_CONFIG_PATH, readConfigFromDisk } from "@/lib/config";
import { twinfolioConfigSchema, type TwinfolioConfig } from "@/lib/config/schema";
import type { ConfigStore } from "@/lib/config/store-types";

const THEME_PATH = join(process.cwd(), "app", "theme.css");

/**
 * FileConfigStore — local-dev / single-machine persistence.
 * Writes twinfolio.json and app/theme.css directly on the filesystem.
 * This is the right store for `npm run dev`; for a deployed site without a
 * writable disk, use GitHubConfigStore instead (CONFIG_STORE=github).
 */
export class FileConfigStore implements ConfigStore {
  readonly label = "Local files";

  async readConfig(): Promise<TwinfolioConfig> {
    // Re-read fresh from disk (no env overrides) so the editor reflects the
    // latest saved twinfolio.json. The public site still uses the module-load
    // `config` until restart — the admin surfaces that.
    return readConfigFromDisk();
  }

  async writeConfig(next: TwinfolioConfig): Promise<void> {
    const parsed = twinfolioConfigSchema.parse(next);
    // When a gitignored local override exists, save THERE — so the owner's edits
    // don't overwrite the committed example `twinfolio.json`. A fresh clone has
    // no override, so saves land in twinfolio.json as usual.
    const target = existsSync(LOCAL_CONFIG_PATH) ? LOCAL_CONFIG_PATH : CONFIG_PATH;
    writeFileSync(target, JSON.stringify(parsed, null, 2) + "\n", "utf-8");
  }

  async writeThemeCss(css: string): Promise<void> {
    writeFileSync(THEME_PATH, css, "utf-8");
  }

  async readThemeCss(): Promise<string> {
    try {
      return readFileSync(THEME_PATH, "utf-8");
    } catch {
      return "";
    }
  }
}
