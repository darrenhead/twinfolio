import { execFile } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";

import { NextResponse } from "next/server";

import { isAdminRequest } from "@/lib/auth/admin";
import { readGhCookie } from "@/lib/config/github-auth";

export const runtime = "nodejs";

/**
 * "Go live" — publish the local clone to a brand-new GitHub repo, from the
 * onboarding wizard. LOCAL-DEV ONLY: this shells out to `git` in the working
 * tree, which only makes sense on the owner's own machine (`npm run dev`). On a
 * deployed server it's refused (`local_only`).
 *
 * Flow: create an empty repo via the GitHub API using the device-flow token,
 * commit the current content, then push to the new repo over an ephemeral
 * token-auth URL (which is never logged and never stored as a remote).
 */

const execFileAsync = promisify(execFile);

/** Run a git command in the repo root. ~60s ceiling so a hung push can't wedge
 *  the route. Returns stdout/stderr; throws on non-zero exit. */
async function git(args: string[]): Promise<{ stdout: string; stderr: string }> {
  return execFileAsync("git", args, {
    cwd: process.cwd(),
    timeout: 60_000,
    maxBuffer: 1024 * 1024 * 8,
  });
}

/** Sanitize a requested repo name to GitHub-safe characters. */
function sanitizeName(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.trim().replace(/[^A-Za-z0-9._-]/g, "");
}

/** Strip a token out of any error text before it reaches the client/logs. */
function scrub(message: string, token: string): string {
  let out = message;
  if (token) out = out.split(token).join("***");
  // Belt-and-braces: redact any x-access-token URL fragment.
  out = out.replace(/x-access-token:[^@\s]+@/g, "x-access-token:***@");
  return out.length > 300 ? `${out.slice(0, 300)}…` : out;
}

export async function POST(req: Request): Promise<Response> {
  // 1) Local dev only — this performs git operations on the working tree.
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json({ error: "local_only" }, { status: 400 });
  }
  // 2) Admin gate.
  if (!isAdminRequest(req)) {
    return NextResponse.json({ error: "admin_locked" }, { status: 401 });
  }
  // 3) Must have a connected GitHub token (device-flow cookie).
  const cookie = readGhCookie(req.headers.get("cookie"));
  const token = cookie?.token;
  if (!token) {
    return NextResponse.json({ error: "not_connected" }, { status: 400 });
  }

  // 4) Parse + validate the requested repo name.
  let body: { name?: unknown; private?: unknown };
  try {
    body = (await req.json()) as { name?: unknown; private?: unknown };
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const name = sanitizeName(body.name);
  if (!name) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const isPrivate = body.private === false ? false : true;

  // 5) Create the repo on GitHub.
  let owner: string;
  let repoName: string;
  try {
    const res = await fetch("https://api.github.com/user/repos", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name, private: isPrivate, auto_init: false }),
      cache: "no-store",
    });
    if (res.status === 422) {
      // Most common 422 cause is a name collision.
      return NextResponse.json({ error: "name_taken" }, { status: 409 });
    }
    if (!res.ok) {
      return NextResponse.json({ error: "publish_failed", message: `github_${res.status}` }, { status: 500 });
    }
    const repo = (await res.json()) as {
      name?: string;
      owner?: { login?: string };
    };
    owner = repo.owner?.login ?? "";
    repoName = repo.name ?? name;
    if (!owner) {
      return NextResponse.json({ error: "publish_failed", message: "no_owner" }, { status: 500 });
    }
  } catch (err) {
    const message = scrub(err instanceof Error ? err.message : "network", token);
    return NextResponse.json({ error: "publish_failed", message }, { status: 500 });
  }

  // 5b) Tidy: rename package.json "name" to match the new repo, so the published
  // project doesn't say "twinfolio" internally. Cosmetic (the Vercel URL comes
  // from the repo name, not this) and best-effort — a failure never blocks the
  // publish. Targeted line replace to avoid reformatting the whole file.
  try {
    const slug = repoName
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, "-")
      .replace(/^[-_.]+|[-_.]+$/g, "");
    if (slug) {
      const pkgPath = join(process.cwd(), "package.json");
      const raw = readFileSync(pkgPath, "utf-8");
      const next = raw.replace(/^(\s*"name":\s*)"[^"]*"/m, `$1"${slug}"`);
      if (next !== raw) writeFileSync(pkgPath, next);
    }
  } catch {
    /* leave package.json as-is */
  }

  // 6) Ensure a git repo + commit current content, then push to the new repo.
  try {
    // Is this already a git repo?
    let insideRepo = true;
    try {
      await git(["rev-parse", "--is-inside-work-tree"]);
    } catch {
      insideRepo = false;
    }

    if (!insideRepo) {
      await git(["init"]);
      await git(["add", "-A"]);
      await commitIgnoringEmpty(["commit", "-m", "Initial Twinfolio"]);
    } else {
      // Commit any uncommitted onboarding edits. `git add -A` + commit; a clean
      // tree (nothing to commit) is fine and ignored.
      await git(["add", "-A"]);
      await commitIgnoringEmpty(["commit", "-m", "Twinfolio onboarding edits"]);
    }

    // Best-effort: set a clean (token-free) origin remote if none exists.
    let hasOrigin = true;
    try {
      await git(["remote", "get-url", "origin"]);
    } catch {
      hasOrigin = false;
    }
    if (!hasOrigin) {
      await git(["remote", "add", "origin", `https://github.com/${owner}/${repoName}.git`]).catch(() => {});
    }

    // Push to the new repo over an ephemeral token-auth URL (never logged/stored).
    const authUrl = `https://x-access-token:${token}@github.com/${owner}/${repoName}.git`;
    await git(["push", authUrl, "HEAD:refs/heads/main"]);
  } catch (err) {
    const message = scrub(err instanceof Error ? err.message : "git_failed", token);
    return NextResponse.json({ error: "publish_failed", message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    repo: `${owner}/${repoName}`,
    url: `https://github.com/${owner}/${repoName}`,
  });
}

/** Run a `git commit`, swallowing the "nothing to commit" non-error so a clean
 *  tree doesn't abort the publish. Re-throws anything else. */
async function commitIgnoringEmpty(args: string[]): Promise<void> {
  try {
    await git(args);
  } catch (err) {
    const text = err instanceof Error ? `${err.message}` : String(err);
    if (/nothing to commit|no changes added|working tree clean/i.test(text)) return;
    throw err;
  }
}
