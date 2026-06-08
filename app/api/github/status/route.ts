import { NextResponse } from "next/server";

import { isAdminRequest } from "@/lib/auth/admin";
import { hasGitHubEnv } from "@/lib/config/github-store";
import {
  githubConnectAvailable,
  inferredRepoTarget,
  readGhCookie,
} from "@/lib/config/github-auth";

export const runtime = "nodejs";

export type GitHubStatus = {
  /** The "Connect GitHub" flow is set up on this deploy (client id present). */
  available: boolean;
  /** A device-flow connection is active (token in the tw_gh cookie). */
  connected: boolean;
  /** Git-mode is active via the legacy GITHUB_* env vars (PAT), not a cookie. */
  envMode: boolean;
  login?: string;
  owner?: string;
  repo?: string;
};

/** Current GitHub-connection state for the Studio's Connect card. Admin-gated. */
export async function GET(req: Request): Promise<Response> {
  if (!isAdminRequest(req)) {
    return NextResponse.json({ error: "admin_locked" }, { status: 401 });
  }

  const cookieHeader = req.headers.get("cookie");
  // `connected` = a device-flow token exists (the cookie), independent of whether
  // a commit TARGET is resolvable. owner/repo come from the cookie or the
  // env/Vercel git vars; they can be empty in local dev (no VERCEL_GIT_*), which
  // must NOT make a real connection read as disconnected.
  const cookie = readGhCookie(cookieHeader);
  const envMode = process.env.CONFIG_STORE === "github" && hasGitHubEnv();
  const target = inferredRepoTarget();
  const owner = cookie?.owner || target.owner;
  const repo = cookie?.repo || target.repo;

  const body: GitHubStatus = {
    available: githubConnectAvailable(),
    connected: Boolean(cookie),
    envMode,
    login: cookie?.login,
    owner: owner || undefined,
    repo: repo || undefined,
  };
  return NextResponse.json(body, { headers: { "cache-control": "no-store" } });
}
