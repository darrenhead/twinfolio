import { NextResponse } from "next/server";

import { isAdminRequest } from "@/lib/auth/admin";
import { hasGitHubEnv } from "@/lib/config/github-store";
import {
  githubAuthFromCookie,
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
  const auth = githubAuthFromCookie(cookieHeader);
  const cookie = readGhCookie(cookieHeader);
  const envMode = process.env.CONFIG_STORE === "github" && hasGitHubEnv();
  const target = inferredRepoTarget();

  const body: GitHubStatus = {
    available: githubConnectAvailable(),
    connected: Boolean(auth),
    envMode,
    login: cookie?.login,
    owner: auth?.owner || (envMode ? target.owner : undefined),
    repo: auth?.repo || (envMode ? target.repo : undefined),
  };
  return NextResponse.json(body, { headers: { "cache-control": "no-store" } });
}
