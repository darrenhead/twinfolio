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
 * Reads come from the REPO TIP (Contents API), not the build-time bundle: a
 * save commits the FULL file, so editing against a stale snapshot would erase
 * any commit landed since this deploy — including this admin's own previous
 * save while its redeploy is still building. Reads fall back to the bundled
 * snapshot on any failure, so the Studio always has something to edit.
 */

// Repo-tip read cache (module-level, ~15s TTL) so a burst of editor page loads
// doesn't hammer the Contents API. Keyed by repo target + path so the env-PAT
// store and a cookie-connected store never share entries. Writes update the
// entry in place (write-through), keeping read-after-write consistent.
const READ_TTL_MS = 15_000;
const readCache = new Map<string, { at: number; text: string }>();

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
    // Fetch the repo's CURRENT twinfolio.json so the editor never works from a
    // stale build-time snapshot (saves write the whole file — see class doc).
    // Schema-validate the fetched file: the schema carries defaults, so a valid
    // partial file still parses; anything broken falls back to the bundled base.
    // Like the base, this is the raw committed file — no env overrides — so an
    // edit-then-save never bakes env-derived values into the committed file.
    try {
      const raw = await this.fetchRepoFile("twinfolio.json");
      if (raw !== null) {
        const parsed = twinfolioConfigSchema.safeParse(JSON.parse(raw));
        if (parsed.success) return parsed.data;
      }
    } catch {
      // Network/auth/rate-limit failure -> fall through to the bundled snapshot.
    }
    return configBase;
  }

  async readThemeCss(): Promise<string> {
    // Same repo-tip read as readConfig (theme saves also commit the whole file),
    // falling back to the theme.css bundled into the running deploy.
    try {
      const raw = await this.fetchRepoFile("app/theme.css");
      if (raw !== null) return raw;
    } catch {
      // fall through to the bundled file
    }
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

  /** Cache key for a repo-tip file read (unique per target repo + path). */
  private cacheKey(path: string): string {
    return `${this.owner}/${this.repo}@${this.branch}:${path}`;
  }

  /**
   * Fetch a file's current content from the repo tip via the Contents API,
   * through the module-level TTL cache. Returns null when the path exists but
   * carries no inline content (e.g. a directory listing); throws on API errors
   * (callers degrade to their bundled fallback).
   */
  private async fetchRepoFile(path: string): Promise<string | null> {
    const key = this.cacheKey(path);
    const hit = readCache.get(key);
    if (hit && Date.now() - hit.at < READ_TTL_MS) return hit.text;
    const res = await this.octokit.repos.getContent({
      owner: this.owner,
      repo: this.repo,
      path,
      ref: this.branch,
    });
    const data = res.data;
    if (Array.isArray(data) || !("content" in data) || typeof data.content !== "string") {
      return null;
    }
    const text = Buffer.from(data.content, "base64").toString("utf-8");
    readCache.set(key, { at: Date.now(), text });
    return text;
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
    // Write-through: the next read (within or beyond the TTL) must see what was
    // just committed, not a pre-save cache entry.
    readCache.set(this.cacheKey(path), { at: Date.now(), text: content });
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
