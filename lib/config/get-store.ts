import type { ConfigStore } from "@/lib/config/store-types";
import { FileConfigStore } from "@/lib/config/file-store";
import { GitHubConfigStore, hasGitHubEnv } from "@/lib/config/github-store";
import type { GitHubAuth } from "@/lib/config/github-auth";

/**
 * Pick the persistence backend (SPEC §2 adapter spine):
 *   1. a "Connect GitHub" cookie connection  -> commit via the GitHub API
 *   2. CONFIG_STORE=github (+ GITHUB_* env)   -> commit via the GitHub API (PAT)
 *   3. otherwise                              -> write local repo files
 *
 * Route handlers resolve the cookie auth (githubAuthFromCookie) and pass it in;
 * pass nothing for the env/file decision. Degrades safely: an incomplete git
 * setup falls back to the file store rather than crashing the admin.
 */
export function getConfigStore(auth?: GitHubAuth | null): ConfigStore {
  if (auth) return new GitHubConfigStore(auth);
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
export function storePublishes(auth?: GitHubAuth | null): boolean {
  if (auth) return true;
  return process.env.CONFIG_STORE === "github" && hasGitHubEnv();
}
