# Deploying Twinfolio

Twinfolio is a standard Next.js 16 app with **no database**. Deploying is just
pushing to git and setting environment variables. It deploys fine with **zero
keys** (demo mode), so you can ship first and configure after.

This guide covers Vercel (recommended), the full env var reference, the File
Search vs. none decision, git-mode admin, and custom domains.

---

## Option A — Vercel one-click / import (recommended)

1. **Push to GitHub.** Vercel deploys from a git repo. Make sure `.env.local` is
   **not** committed (it's gitignored by default — secrets go in Vercel, not git).

2. **Import the project.** Go to [vercel.com/new](https://vercel.com/new), pick
   your repo. Vercel auto-detects Next.js — no build settings to change
   (`next build`, output handled automatically).

3. **Add environment variables** (Settings → Environment Variables) — see the
   [table below](#environment-variables). You can skip them all for a demo-mode
   deploy and add them later.

4. **Deploy.** Vercel builds and ships. Every subsequent push to your production
   branch (`main`) redeploys automatically.

> **"Deploy to Vercel" button.** To offer one-click installs from your README,
> use a deploy link of the form
> `https://vercel.com/new/clone?repository-url=<your-repo-url>` and append
> `&env=OPENROUTER_API_KEY,GEMINI_API_KEY,...` to prompt for keys during import.

## Option B — Manual / CLI

```bash
npm i -g vercel        # once
vercel                 # link + preview deploy
vercel --prod          # production deploy
```

Set env vars with `vercel env add <NAME>` (or in the dashboard). Pull them back
locally with `vercel env pull .env.local` if you want parity.

Any Node host works too: `npm run build` then `npm run start` behind your own
process manager. Provide the same env vars.

---

## Environment variables

Nothing here is required to **run** — every absent key degrades gracefully.
Names must match `.env.example` exactly.

| Variable | Required? | Effect when set | Effect when absent |
| --- | --- | --- | --- |
| `OPENROUTER_API_KEY` | For real chat | Chat answers in your persona's voice via OpenRouter | **Demo mode** — a friendly canned reply, still streamed |
| `OPENROUTER_MODEL` | No | Overrides the default model id | Uses `models.default` from `twinfolio.json` |
| `GEMINI_API_KEY` | For RAG | Enables Gemini File Search retrieval | RAG returns nothing — twin answers from persona only |
| `GEMINI_FILE_SEARCH_STORE_NAME` | For RAG | The store to query (printed by `provision-store`) | No retrieval, no citations |
| `RAG_BACKEND` | No | `filesearch` (default) or `none` to disable RAG entirely | `filesearch` |
| `RAG_RETRIEVAL_MODEL` | No | Override the retrieval model | `gemini-2.5-flash` |
| `NEXT_PUBLIC_SITE_NAME` | No | Public site name (safe to expose) | `twinfolio.json` `site.name` |
| `NEXT_PUBLIC_SITE_URL` | No | Public URL — set to your real/custom domain | `http://localhost:3000` |
| `ADMIN_TOKEN` | **For prod admin** | Gates `/admin` in production — unlock by visiting the site with a `tw_admin` cookie equal to this value | `/admin` is **locked** in production; open automatically in local dev |
| `OWNER_EMAIL` | No | Reserved owner identifier (usage-cap bypass) — does **not** gate `/admin` | No effect on admin auth |
| `USAGE_SALT` | Recommended | Salts visitor quota keys; rotate to reset all quotas | Falls back to the dev default |
| `USAGE_BYPASS_IPS` | No | Comma-separated IPs that bypass visitor caps (dev) | None |
| `CONFIG_STORE` | For git-admin | `github` to commit edits live; `file` (default) for local | `file` |
| `GITHUB_TOKEN` | For git-admin | Fine-grained PAT, **Contents: Read & Write** on the repo | git-admin disabled |
| `GITHUB_OWNER` | For git-admin | Repo owner (user/org) | git-admin disabled |
| `GITHUB_REPO` | For git-admin | Repo name | git-admin disabled |
| `GITHUB_BRANCH` | No | Branch to commit to | `main` |

> **Never** prefix a secret with `NEXT_PUBLIC_` — that exposes it to the browser.
> Only `NEXT_PUBLIC_SITE_NAME` / `NEXT_PUBLIC_SITE_URL` are intentionally public.

---

## File Search (RAG) vs. none

Twinfolio retrieves grounding passages through a `RagBackend`. You choose:

### FileSearch (default — grounded answers with citations)

1. Set `GEMINI_API_KEY` locally.
2. Build the store from your `content/` folder:

   ```bash
   npm run provision-store
   ```

   It creates a Gemini File Search store, uploads everything in `content/`, and
   **prints `GEMINI_FILE_SEARCH_STORE_NAME=...`**.
3. Put that printed value into both your local `.env.local` **and** your Vercel
   env. The store lives on Google's side, so production only needs the *name* +
   the `GEMINI_API_KEY` — there's nothing to host.
4. Add or update documents later with `npm run ingest <path>` (idempotent by
   content hash), or the `/add-to-corpus` skill.

### None (no retrieval)

Set `RAG_BACKEND=none` (or simply omit the Gemini key/store). The twin answers
from the persona and guardrails alone — no citations. Useful for a pure
personality demo or before you've written a corpus.

---

## Git-mode admin (edit the live site, no database)

By default the `/admin` Studio writes to **local files** (`FileConfigStore`) —
great in dev, but a deployed serverless app can't persist file edits. Git-mode
makes the deployed Studio commit changes back to your repo, which triggers a
redeploy. This is the "git is the database" path.

To enable it in production:

1. Create a **fine-grained GitHub Personal Access Token** scoped to your repo
   with **Contents: Read & Write**.
2. Set these env vars in Vercel:

   ```
   CONFIG_STORE=github
   GITHUB_TOKEN=<your PAT>
   GITHUB_OWNER=<your-username-or-org>
   GITHUB_REPO=<your-repo-name>
   GITHUB_BRANCH=main
   ```

3. Set `ADMIN_TOKEN` (a long random value) so only you can reach `/admin` in
   production — then unlock the Studio by visiting the site with a `tw_admin`
   cookie equal to that token.

Now saving in the Studio commits `twinfolio.json` and/or `app/theme.css` via the
GitHub API, and Vercel redeploys. No database, no server state.

---

## Custom domain

1. In your Vercel project → **Settings → Domains**, add your domain.
2. Follow Vercel's DNS instructions (an `A` record for an apex domain, or a
   `CNAME` for `www`/subdomains).
3. Once it resolves, set `NEXT_PUBLIC_SITE_URL` to the custom domain and redeploy
   so canonical URLs, metadata, and the powered-by/social links are correct.

---

## Post-deploy checklist

- [ ] Site loads on the deployment URL.
- [ ] Chat responds (demo mode if no OpenRouter key — that's expected).
- [ ] If RAG is configured, answers include citations.
- [ ] `ADMIN_TOKEN` is set, so `/admin` is gated in production (unlock via the `tw_admin` cookie).
- [ ] `NEXT_PUBLIC_SITE_URL` matches the live domain.
- [ ] `USAGE_SALT` is a unique value (not the dev default).
