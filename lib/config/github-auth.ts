/**
 * GitHub "Connect" auth — the keyless, database-free path to git-mode admin.
 *
 * Instead of a manually-created fine-grained PAT in env vars, the owner clicks
 * "Connect GitHub" in the Studio and authorizes via GitHub's **Device Flow**.
 * Device Flow needs no callback URL (so it works on any self-host domain) and
 * only a PUBLIC client id (no secret), so a single shared "Twinfolio" OAuth App
 * — registered once by the project maintainer — serves every deploy.
 *
 * The resulting user token is stored in an httpOnly cookie on the owner's OWN
 * deploy (`tw_gh`); it never leaves their site, and is used only to commit
 * twinfolio.json / app/theme.css back to their repo. Still zero-database.
 *
 * Resolution order for the commit target: the connected cookie wins, then the
 * legacy GITHUB_* env vars (the PAT path), then Vercel's git system env vars
 * (so a Vercel deploy auto-knows owner/repo/branch).
 *
 * Server-only by usage (route handlers / server components) — reads process.env
 * and request cookies.
 */

const GH_COOKIE = "tw_gh";
const GH_PENDING_COOKIE = "tw_gh_pending";

/** Classic OAuth scope needed to commit files. (A GitHub App would scope this
 *  per-repo; that's a heavier v2 — see docs/deploy.md.) */
export const GITHUB_DEVICE_SCOPE = "repo";

export type GitHubAuth = {
  token: string;
  owner: string;
  repo: string;
  branch: string;
  /** GitHub login of the connected user (cookie path only). */
  login?: string;
  source: "cookie" | "env";
};

/** Stored (httpOnly) once connected. */
export type GhCookiePayload = {
  token: string;
  login?: string;
  owner?: string;
  repo?: string;
};

/** Pending device-flow state, stored (httpOnly) between start and poll. */
export type GhPendingPayload = {
  deviceCode: string;
  interval: number;
};

export const GITHUB_COOKIE_NAME = GH_COOKIE;
export const GITHUB_PENDING_COOKIE_NAME = GH_PENDING_COOKIE;

/**
 * The shared "Twinfolio" OAuth App's PUBLIC client id. Baked in so every deploy
 * gets the one-click Connect button with zero config — the client id is public
 * by design (GitHub displays it openly; device flow needs no secret). A fork can
 * point at its own OAuth App by setting GITHUB_OAUTH_CLIENT_ID.
 */
const TWINFOLIO_OAUTH_CLIENT_ID = "Ov23li788Ar8747AtUtZ";

export function githubClientId(): string {
  return process.env.GITHUB_OAUTH_CLIENT_ID || TWINFOLIO_OAUTH_CLIENT_ID;
}

/** Whether the "Connect GitHub" flow is available on this deploy. */
export function githubConnectAvailable(): boolean {
  return githubClientId().length > 0;
}

// ── cookie codec (base64url JSON — keeps tokens out of cookie-unsafe chars) ──

export function encodeCookiePayload(payload: unknown): string {
  return Buffer.from(JSON.stringify(payload), "utf-8").toString("base64url");
}

function decodeCookiePayload<T>(raw: string | undefined): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(Buffer.from(raw, "base64url").toString("utf-8")) as T;
  } catch {
    return null;
  }
}

/** Pull one cookie value out of a raw `Cookie:` header. */
export function readCookie(cookieHeader: string | null | undefined, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return undefined;
}

/** Resolve owner/repo/branch from the connected cookie, then env, then Vercel. */
function resolveTarget(cookie: GhCookiePayload | null): { owner: string; repo: string; branch: string } {
  const owner = cookie?.owner || process.env.GITHUB_OWNER || process.env.VERCEL_GIT_REPO_OWNER || "";
  const repo = cookie?.repo || process.env.GITHUB_REPO || process.env.VERCEL_GIT_REPO_SLUG || "";
  const branch = process.env.GITHUB_BRANCH || process.env.VERCEL_GIT_COMMIT_REF || "main";
  return { owner, repo, branch };
}

/** Repo target inferred from env/Vercel (for showing the owner/repo before connect). */
export function inferredRepoTarget(): { owner: string; repo: string; branch: string } {
  return resolveTarget(null);
}

/** Read the connected GitHub cookie payload from a raw Cookie header. */
export function readGhCookie(cookieHeader: string | null | undefined): GhCookiePayload | null {
  const payload = decodeCookiePayload<GhCookiePayload>(readCookie(cookieHeader, GH_COOKIE));
  return payload?.token ? payload : null;
}

/** Read the pending device-flow payload from a raw Cookie header. */
export function readGhPending(cookieHeader: string | null | undefined): GhPendingPayload | null {
  const payload = decodeCookiePayload<GhPendingPayload>(readCookie(cookieHeader, GH_PENDING_COOKIE));
  return payload?.deviceCode ? payload : null;
}

/**
 * The cookie-connected GitHub auth for this request, or null when not connected
 * (or the connection has no resolvable repo target). This is the *opt-in* signal
 * that git-mode is active — the env PAT path is handled separately in get-store.
 */
export function githubAuthFromCookie(cookieHeader: string | null | undefined): GitHubAuth | null {
  const cookie = readGhCookie(cookieHeader);
  if (!cookie) return null;
  const { owner, repo, branch } = resolveTarget(cookie);
  if (!owner || !repo) return null;
  return { token: cookie.token, owner, repo, branch, login: cookie.login, source: "cookie" };
}
