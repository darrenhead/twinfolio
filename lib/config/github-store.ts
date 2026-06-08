import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Octokit } from "@octokit/rest";
import { configBase } from "@/lib/config";
import { twinfolioConfigSchema, type TwinfolioConfig } from "@/lib/config/schema";
import type { ConfigStore } from "@/lib/config/store-types";

/**
 * GitHubConfigStore — "git is the database" for a deployed site.
 *
 * Commits twinfolio.json / app/theme.css straight to the repo via the GitHub
 * Contents API. A platform redeploy then picks up the change. Needs a
 * fine-grained PAT with "Contents: Read & Write":
 *   GITHUB_TOKEN, GITHUB_OWNER, GITHUB_REPO, GITHUB_BRANCH (default "main").
 *
 * Reads fall back to the locally-bundled `config` (the committed snapshot the
 * running build was deployed with), so the Studio always has something to edit.
 */
export class GitHubConfigStore implements ConfigStore {
  readonly label: string;

  private readonly octokit: Octokit;
  private readonly owner: string;
  private readonly repo: string;
  private readonly branch: string;

  /**
   * Auth comes either from an injected connection (the "Connect GitHub" device
   * flow — token in a cookie, owner/repo resolved per-request) or, when omitted,
   * from the legacy GITHUB_* env vars (the fine-grained-PAT path).
   */
  constructor(auth?: { token?: string; owner?: string; repo?: string; branch?: string }) {
    this.owner = auth?.owner ?? process.env.GITHUB_OWNER ?? "";
    this.repo = auth?.repo ?? process.env.GITHUB_REPO ?? "";
    this.branch = auth?.branch || process.env.GITHUB_BRANCH || "main";
    this.octokit = new Octokit({ auth: auth?.token ?? process.env.GITHUB_TOKEN });
    this.label = `GitHub: ${this.owner || "?"}/${this.repo || "?"}`;
  }

  async readConfig(): Promise<TwinfolioConfig> {
    // The deployed bundle already merged twinfolio.json; reuse the base (no env
    // overrides) so an edit-then-save never bakes env-derived values into the
    // committed file. Avoids an extra API round-trip and read-token limits.
    return configBase;
  }

  async readThemeCss(): Promise<string> {
    // Read the theme.css bundled into the running deploy (the committed snapshot).
    try {
      return readFileSync(join(process.cwd(), "app", "theme.css"), "utf-8");
    } catch {
      return "";
    }
  }

  async writeConfig(next: TwinfolioConfig): Promise<void> {
    const parsed = twinfolioConfigSchema.parse(next);
    const content = JSON.stringify(parsed, null, 2) + "\n";
    await this.commitFile("twinfolio.json", content, "chore(config): update twinfolio.json via /admin");
  }

  async writeThemeCss(css: string): Promise<void> {
    await this.commitFile("app/theme.css", css, "style(theme): update app/theme.css via /admin Theme Studio");
  }

  /** Create or update a file at `path` on the configured branch. */
  private async commitFile(path: string, content: string, message: string): Promise<void> {
    const sha = await this.currentSha(path);
    await this.octokit.repos.createOrUpdateFileContents({
      owner: this.owner,
      repo: this.repo,
      path,
      branch: this.branch,
      message,
      content: Buffer.from(content, "utf-8").toString("base64"),
      ...(sha ? { sha } : {}),
    });
  }

  /** Get the blob SHA of an existing file (required to update), or undefined. */
  private async currentSha(path: string): Promise<string | undefined> {
    try {
      const res = await this.octokit.repos.getContent({
        owner: this.owner,
        repo: this.repo,
        path,
        ref: this.branch,
      });
      const data = res.data;
      if (!Array.isArray(data) && "sha" in data) return data.sha;
      return undefined;
    } catch {
      // File does not exist yet -> create it (no sha).
      return undefined;
    }
  }
}

/** True when all required GitHub env vars are present. */
export function hasGitHubEnv(): boolean {
  return Boolean(process.env.GITHUB_TOKEN && process.env.GITHUB_OWNER && process.env.GITHUB_REPO);
}
