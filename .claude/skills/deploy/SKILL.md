---
name: deploy
description: >-
  Ship a Twinfolio site live on Vercel. Use when the user says "/deploy", "put
  this online", "deploy to Vercel", "go live", or "set up my production env".
  Walks the full path — push to GitHub, import to Vercel, set env vars, optional
  custom domain and git-mode admin — referencing docs/deploy.md.
allowed-tools: Read Bash(git status) Bash(git remote -v) Bash(git rev-parse *)
---

# Deploy to Vercel

Get the user's Twinfolio live. The canonical reference is **`docs/deploy.md`** —
`Read` it first and follow it; this skill is the conversational driver. Twinfolio
is a standard Next.js app with **no database**, so deployment is just env vars +
a push.

## 1. Pre-flight

```bash
git status --short     # working tree should be clean before deploy
git remote -v          # is there a GitHub remote already?
```

Confirm:
- The repo is pushed to GitHub (Vercel imports from a git repo). If there's no remote, walk them through creating a repo and pushing `main`.
- `.env.local` is **gitignored** (it is by default) — secrets must never be committed. They go into Vercel's env settings instead.

## 2. Decide the deployment shape (from docs/deploy.md)

Ask two questions:

1. **Real chat?** Needs `OPENROUTER_API_KEY` in Vercel. Without it the live site runs demo mode — fine for a first deploy.
2. **RAG on?** Needs `GEMINI_API_KEY` **and** a provisioned store. The store is created by `npm run provision-store` (run locally, since it reads `content/`), which prints `GEMINI_FILE_SEARCH_STORE_NAME` — that value goes into Vercel env. The File Search store lives on Google's side, so production just needs the name + key.

## 3. Import to Vercel + set env vars

Direct them to https://vercel.com/new, import the GitHub repo, framework
auto-detects as Next.js. Then set environment variables (see the table in
`docs/deploy.md`). The essential ones:

| Variable | Purpose |
| --- | --- |
| `OPENROUTER_API_KEY` | Real chat brain (omit → demo mode) |
| `GEMINI_API_KEY` | RAG retrieval (omit → no citations) |
| `GEMINI_FILE_SEARCH_STORE_NAME` | The store name printed by `provision-store` |
| `NEXT_PUBLIC_SITE_NAME` / `NEXT_PUBLIC_SITE_URL` | Public identity |
| `ADMIN_TOKEN` | **Gates `/admin` in production** — unlock by visiting with a `tw_admin` cookie equal to this value (open in local dev) |
| `USAGE_SALT` | Set a unique value (rotates visitor quotas) |

Optional **git-mode admin** (edit the live site with no database — the Studio
commits `twinfolio.json` / `app/theme.css` back to GitHub via the API):

| Variable | Purpose |
| --- | --- |
| `CONFIG_STORE` | Set to `github` to enable commits from `/admin` |
| `GITHUB_TOKEN` | Fine-grained PAT, **Contents: Read & Write** on the repo |
| `GITHUB_OWNER` / `GITHUB_REPO` / `GITHUB_BRANCH` | Repo coordinates (branch defaults to `main`) |

## 4. Deploy + verify

Vercel builds and deploys on import (and on every push to `main` after). When
it's live, have the user:

- Open the deployment URL and test the chat.
- Visit `/admin` — in production it's gated by `ADMIN_TOKEN` (unlock with a `tw_admin` cookie equal to the token; it shows a setup notice if `ADMIN_TOKEN` isn't set).
- Confirm citations appear if RAG is configured.

## 5. Custom domain (optional)

In the Vercel project → **Settings → Domains**, add their domain and follow the
DNS instructions (A / CNAME records). Once it resolves, update
`NEXT_PUBLIC_SITE_URL` to the custom domain and redeploy so metadata and the
powered-by/canonical links are correct. Full steps live in `docs/deploy.md`.

## 6. Hand off

Summarize: the live URL, which features are lit up (chat / RAG / git-admin), and
that every future `git push` to `main` auto-deploys.
