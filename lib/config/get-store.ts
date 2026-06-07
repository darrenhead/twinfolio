import type { ConfigStore } from "@/lib/config/store-types";
import { FileConfigStore } from "@/lib/config/file-store";
import { GitHubConfigStore, hasGitHubEnv } from "@/lib/config/github-store";

/**
 * Pick the persistence backend by env (SPEC §2 adapter spine):
 *   CONFIG_STORE=github (+ GITHUB_* present)  -> commit via the GitHub API
 *   otherwise                                 -> write local repo files
 *
 * Degrades safely: if "github" is requested but env is incomplete, fall back
 * to the file store rather than crashing the admin.
 */
export function getConfigStore(): ConfigStore {
  if (process.env.CONFIG_STORE === "github" && hasGitHubEnv()) {
    return new GitHubConfigStore();
  }
  return new FileConfigStore();
}

/**
 * True when a Studio save *publishes* — i.e. the active store commits to the
 * repo and triggers a redeploy (git-mode), rather than writing a local file.
 * Drives the "Publish" reframe + "goes live in ~1 min" warning in the admin.
 */
export function storePublishes(): boolean {
  return process.env.CONFIG_STORE === "github" && hasGitHubEnv();
}
