# Deploying Twinfolio

Twinfolio is a standard Next.js 16 app with **no database**. Putting it online is
just pushing to git and setting a few environment variables — and it deploys fine
with **zero keys** (demo mode), so you can ship first and configure after.

This guide is the complete path for a non-DevOps owner: push to GitHub, import on
Vercel, the full env var table, custom domains, and the **two no-database ways to
keep a live site updatable** without ever redeploying by hand.

---

## TL;DR

```
1. Push your repo to GitHub.
2. Import it at vercel.com/new → Deploy. (Works with no env vars → demo mode.)
3. Add keys when ready: OPENROUTER_API_KEY (chat) + GEMINI_API_KEY (RAG).
4. To edit the live site with no database, pick one (or both):
     • Git-mode admin  → CONFIG_STORE=github + a GitHub PAT  (edits config, commits, redeploys)
     • Vercel Blob     → BLOB_READ_WRITE_TOKEN                (live corpus + re-index, NO redeploy)
5. Lock /admin in prod → set ADMIN_TOKEN, then log in at /admin.
```

> **⚠️ The Studio is read-only in production unless you enable git-mode admin.**
> A serverless host (Vercel) can't write its filesystem at runtime, so saving the
> **theme or any config** in `/admin` only persists when you set
> **`CONFIG_STORE=github` + the `GITHUB_*` vars** (§5a). Each save then **commits
> `app/theme.css` / `twinfolio.json` to your repo and redeploys** (≈30–60s to go
> live) — "git is the database." Without those vars, saves don't stick. (Local
> `npm run dev` writes the files directly, so this only affects deployed sites.)

---

## 1 · Push to GitHub

Vercel deploys from a git repo, so first get yours on GitHub.

```bash
git remote -v           # confirm your fork's origin (or `gh repo create`)
git push -u origin main
```

Your secrets stay out of git: `.env.local` is gitignored by default. **Keys go in
Vercel, never in the repo.** (See the env table in §3.)

---

## 2 · Import on Vercel

1. Go to **[vercel.com/new](https://vercel.com/new)** and pick your repo.
2. Vercel **auto-detects Next.js** — there are no build settings to change. The
   project's build command (`npm run vercel-build`) runs `npm run embed` to build
   the local vectors index, then `next build`.
3. (Optional) Add environment variables now — see the [table below](#3--environment-variables).
   **You can skip them all** and add them later.
4. Click **Deploy**.

Every future push to your production branch (`main`) redeploys automatically.

### CLI alternative

```bash
npm i -g vercel        # once
vercel                 # link + preview deploy
vercel --prod          # production deploy
vercel env add <NAME>  # add an env var (or use the dashboard)
vercel env pull .env.local   # pull prod vars down for local parity
```

Any Node host works too: `npm run build` then `npm run start` behind your own
process manager, with the same env vars.

### "Deploy to Vercel" button

To offer one-click installs from your README, use a clone link of the form
`https://vercel.com/new/clone?repository-url=<your-repo-url>`, optionally appending
`&env=OPENROUTER_API_KEY,GEMINI_API_KEY,ADMIN_TOKEN` to prompt for keys during
import.

---

## 3 · Environment variables

**Nothing here is required to _run_.** Every absent key degrades gracefully — a
keyless deploy boots in demo mode (§4). Variable names must match `.env.example`
exactly. Set them in **Vercel → Settings → Environment Variables** (or `vercel env add`).

| Variable | What it does | Required? | Where to get it |
| --- | --- | --- | --- |
| `OPENROUTER_API_KEY` | The chat brain. Set it and the twin answers in your voice via OpenRouter. Absent → **demo mode** (a friendly canned reply, still streamed). | For real chat | [openrouter.ai/keys](https://openrouter.ai/keys) |
| `OPENROUTER_MODEL` | Overrides the default model id (any OpenRouter model). Absent → `models.default` from `twinfolio.json`. | Optional | An [OpenRouter model id](https://openrouter.ai/models) |
| `GEMINI_API_KEY` | Powers retrieval (RAG) — embeddings for the local backend, or Gemini File Search. Also unlocks the voice interview. Absent → no retrieval; the twin answers from persona only, no citations. | For RAG / voice | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) |
| `GEMINI_FILE_SEARCH_STORE_NAME` | The Gemini File Search store to query. **Only needed for the File Search backend.** Printed by `npm run provision-store`. Absent → no File Search retrieval. | For File Search RAG | Output of `npm run provision-store` |
| `RAG_BACKEND` | Overrides `rag.backend` from `twinfolio.json` — `local` (default), `filesearch`, or `none`. Usually you set this in `twinfolio.json`, not here. | Optional | You choose: `local` \| `filesearch` \| `none` |
| `RAG_RETRIEVAL_MODEL` | Overrides the File Search retrieval model. Absent → `rag.retrievalModel` from `twinfolio.json`. | Optional | A Gemini model id |
| `NEXT_PUBLIC_SITE_NAME` | Public site name (safe to expose to the browser). Absent → `site.name` from `twinfolio.json`. | Optional | You choose |
| `NEXT_PUBLIC_SITE_URL` | Public canonical URL — **set this to your live/custom domain** so metadata, OG tags, and social links are right. Absent → `http://localhost:3000`. | Recommended | Your deployment / custom domain |
| `ADMIN_TOKEN` | Gates `/admin` on a deployed site. Set a long random value, then log in at `/admin` (the server sets the `tw_admin` cookie). Absent → `/admin` is **open in `npm run dev` only**, and **locked everywhere else**. | **For prod admin** | Generate one (see §6) |
| `OWNER_EMAIL` | Reserved owner identifier; bypasses usage caps for a future signed-in owner check. Does **not** gate `/admin`. | Optional | Your email |
| `USAGE_SALT` | Salts per-visitor quota keys. Rotate it to reset all in-flight visitor quotas (abuse valve). Absent → falls back to the dev default. | Recommended | Any long random string |
| `USAGE_BYPASS_IPS` | Comma-separated IPs that skip visitor caps. **Leave empty in production** — `x-forwarded-for` is spoofable on some hosts. | Optional (dev) | Trusted local/NAT IPs |
| `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` | Make usage counts **persistent and shared across instances** (§5c) so visitor caps actually hold on serverless. Set **both**. Absent → counts live per serverless instance (reset on cold start, approximate). | For accurate caps | [Upstash](https://upstash.com) or Vercel → Storage → Upstash |
| `GITHUB_OAUTH_CLIENT_ID` | Public client id of a shared "Twinfolio" GitHub OAuth App — powers the one-click **"Connect GitHub"** button (device flow) for git-mode admin, with no PAT (§5a, Option A). Safe to expose. Absent → the Connect button shows a setup note; use the PAT path instead. | For 1-click git-mode | Register an OAuth App once (§5a) |
| `CONFIG_STORE` | `github` makes the deployed `/admin` commit edits back to your repo (git-mode admin via the **PAT** path, §5a Option B). Not needed for the Connect-GitHub path. Absent / `file` → local file writes (dev only). | For PAT git-mode | You set: `github` |
| `GITHUB_TOKEN` | Fine-grained GitHub PAT with **Contents: Read & Write** on the repo. Required for the PAT path (`CONFIG_STORE=github`); not needed if you use Connect GitHub. | For PAT git-mode | [GitHub → Settings → Developer settings](https://github.com/settings/tokens?type=beta) |
| `GITHUB_OWNER` | Repo owner (your username or org). | For git-mode admin | Your GitHub handle |
| `GITHUB_REPO` | Repo name. | For git-mode admin | Your repo name |
| `GITHUB_BRANCH` | Branch to commit to. Absent → `main`. | Optional | e.g. `main` |
| `BLOB_READ_WRITE_TOKEN` | Enables Vercel Blob storage. With it, the deployed admin can add corpus files **and re-index live with no redeploy** (§5b). Absent → corpus + vectors are read-only on the deployed site (the committed baseline). | For live corpus | Vercel → Storage → Blob (see §5b) |

> **Never** prefix a secret with `NEXT_PUBLIC_` — that ships it to the browser.
> Only `NEXT_PUBLIC_SITE_NAME` and `NEXT_PUBLIC_SITE_URL` are intentionally public.
> All other keys are read **server-side only** (route handlers, server actions,
> scripts) and are never sent to the client.

---

## 4 · Deploying without keys = demo mode

A zero-key deploy is fully functional and is the intended first step:

- **No `OPENROUTER_API_KEY`** → `/api/chat` streams a friendly canned "demo mode"
  reply (still via the real stream, so the UI works end to end).
- **No `GEMINI_API_KEY`** (or no index / store) → retrieval returns nothing; the
  twin answers from the persona only, with no citations. Never throws.
- **No `ADMIN_TOKEN`** → `/admin` is locked in production (open only in `npm run dev`).

So you can import, deploy, share the URL, and _then_ add keys when you're ready.
Adding an env var and redeploying lights up each capability with no code changes.

---

## 5 · Keep a live site updatable — with no database

The deployed serverless filesystem isn't writable across requests, so out of the
box your live `/admin` can read but not persist. There are **two independent,
no-database mechanisms** to fix that — config and corpus are handled separately,
and you can use either or both.

| What you want to edit live | Mechanism | Env vars | Redeploy? |
| --- | --- | --- | --- |
| Identity, branding, theme, models, usage (`twinfolio.json` / `app/theme.css`) | **Git-mode admin** (§5a) | `CONFIG_STORE=github` + `GITHUB_*` | Yes — the commit triggers one |
| Corpus files + the search index (add docs, re-index) | **Vercel Blob** (§5b) | `BLOB_READ_WRITE_TOKEN` | No — updates instantly |

### 5a · Git-mode admin (config edits → commit → redeploy)

This is the "git is the database" path. With it, saving in the `/admin` Studio
commits `twinfolio.json` and/or `app/theme.css` straight to your repo via the
GitHub API, and Vercel redeploys from that commit. There are **two ways** to turn
it on — pick one.

#### Option A — Connect GitHub (recommended, no token)

The Studio's **Deploy** tab has a **"Connect GitHub"** button (GitHub *Device
Flow*): click it, open `github.com/login/device`, enter the shown code, authorize
— done. The token is stored only in **your browser cookie on your own deploy**
(never in env, never in a database), `owner`/`repo`/`branch` are auto-detected
from Vercel's git env, and saves start committing immediately. A non-technical
owner can do this themselves; no PAT, no env vars.

It needs **one** thing set on the deploy — a shared OAuth App's **public** client
id (no secret):

```
GITHUB_OAUTH_CLIENT_ID=<the Twinfolio OAuth App client id>
```

> **Maintainer / first deployer — register the shared OAuth App once (≈5 min):**
> GitHub → **Settings → Developer settings → OAuth Apps → New OAuth App**. Name it
> "Twinfolio", set any Homepage URL (a callback URL is *not used* by device flow,
> so put anything, e.g. your site). Create it, then on the app's page **enable
> "Device Flow"** and copy the **Client ID**. That client id is public and safe to
> share — set it as `GITHUB_OAUTH_CLIENT_ID` on every deploy (or bake it in as the
> repo's default). One app serves all your sites. *(It's also the seed for a future
> hosted version.)* The classic-OAuth token it issues carries `repo` scope; a
> GitHub App would scope per-repo — a heavier future upgrade.

#### Option B — Fine-grained PAT (manual fallback)

No OAuth App to register, but you create + paste a token and set owner/repo:

1. **Create a fine-grained GitHub PAT.** GitHub → Settings → Developer settings →
   **Fine-grained tokens**. Scope it to **only your Twinfolio repo**, and grant
   **Repository permissions → Contents: Read & Write**. Copy the token.
2. **Set these env vars in Vercel:**

   ```
   CONFIG_STORE=github
   GITHUB_TOKEN=<your PAT>
   GITHUB_OWNER=<your-username-or-org>
   GITHUB_REPO=<your-repo-name>
   GITHUB_BRANCH=main
   ```

#### Either way

- **Set `ADMIN_TOKEN`** (§6) so only you can reach the Studio in production.
- Redeploy. Now every save in the Studio commits the file and Vercel rebuilds —
  no database, no server state. If neither path is configured, the store degrades
  safely to local file writes (a no-op on serverless) rather than crashing the
  admin — saves just won't persist until you connect.

### 5b · Vercel Blob (live corpus + re-index, no redeploy)

Git-mode handles config; **Blob handles your knowledge.** With a Blob token set,
corpus files you add from the deployed admin (or the self-interview) and the
search index persist in Vercel Blob and load at runtime — so you can **add
documents and re-index a production site instantly, with no redeploy**.

1. In your Vercel project → **Storage → Create → Blob** and create a store.
   Vercel wires it to your project and exposes a `BLOB_READ_WRITE_TOKEN`.
2. Make sure `BLOB_READ_WRITE_TOKEN` is present in the project's env (Vercel adds
   it for you when you create the store; confirm it's there for Production).
3. Redeploy once so the running build picks up the token.

After that, the deployed admin's **Re-index** button rebuilds the index in place,
and newly added corpus files merge with your committed baseline (Blob wins by
name). Without a Blob token, the deployed corpus and index stay read-only — your
committed `content/` and `content/.vectors.json` baseline — and you'd re-index by
committing locally and pushing.

> **Most owners want both:** git-mode admin so identity/theme/model edits stick,
> and Blob so the interview and corpus uploads work live. Local vectors (the
> default backend) re-index fine on Blob; Gemini File Search stores live on
> Google's side and need no Blob at all.

### 5c · Persistent usage caps (Upstash Redis — optional)

The chat meter caps spend on **your** AI key: a site-wide daily turn/token budget
plus a per-visitor daily turn cap. By default those counts live in each
serverless instance's memory — they reset on cold start and aren't shared across
regions, so on a busy multi-instance deploy the caps are only a **soft, approximate
brake**. Fine for a personal site; not enough if you're worried about a visitor
spike running up your bill.

Point the meter at a shared store and the counts become **exact and global** — every
instance sees the same totals, so visitor caps actually hold:

1. Create a free **Upstash Redis** database — in **Vercel → Storage → Marketplace →
   "Upstash for Redis"** (it wires the env vars straight into your project), or
   directly at [upstash.com](https://upstash.com) and paste the creds yourself.
2. Confirm the project has the **REST** URL + token. The app reads either pair, so
   you don't have to rename anything:

   ```
   UPSTASH_REDIS_REST_URL=https://<your-db>.upstash.io
   UPSTASH_REDIS_REST_TOKEN=<your-rest-token>
   # …or the Vercel-KV-style names the integration sometimes injects instead:
   # KV_REST_API_URL / KV_REST_API_TOKEN  (both work)
   ```

3. Redeploy once. The meter detects the creds and switches over automatically; the
   `/admin` usage readout drops its "approximate (per instance)" note.

It uses the Upstash **REST API over `fetch`** — no new dependency — with UTC
day-bucketed counters that self-expire (~25h TTL), so there's no schema and nothing
to clean up. If Upstash is ever unreachable the meter **fails open** (it won't block
a chat over a Redis hiccup), and with the vars unset it degrades silently to the
in-memory default.

---

## 6 · Unlocking `/admin` in production (`ADMIN_TOKEN` + `tw_admin`)

In local dev (`npm run dev`) the Studio is open. On a deployed site it's **locked
by default** — and stays locked unless you set a token. The auth model is one
shared secret in env plus a session cookie. No database.

1. **Generate a long random token** and set it in Vercel as `ADMIN_TOKEN`:

   ```bash
   openssl rand -hex 32
   ```

2. Redeploy so the server picks up the variable.
3. Visit **`/admin`** on your live site. You'll get a password prompt — enter the
   `ADMIN_TOKEN` value. On success the server sets an **httpOnly, Secure,
   SameSite=Lax `tw_admin` cookie** (valid 30 days) and the Studio unlocks.

Notes:

- When `ADMIN_TOKEN` is set, the gate is **authoritative in every environment** —
  including local dev — so the token behaves identically everywhere.
- When `ADMIN_TOKEN` is **unset**, the Studio is open only under `npm run dev` and
  **denied** in production (a misconfigured deploy fails closed, not open).
- The cookie is set for you by the login flow; you don't craft it by hand.

---

## 7 · Custom domain

1. In your Vercel project → **Settings → Domains**, add your domain.
2. Follow Vercel's DNS instructions (an `A` record for an apex domain, or a
   `CNAME` for `www`/subdomains) at your registrar.
3. Once it resolves, set **`NEXT_PUBLIC_SITE_URL`** to the custom domain and
   redeploy, so canonical URLs, metadata, and social/powered-by links are correct.

---

## 8 · Choosing a retrieval backend

The backend is set by `rag.backend` in `twinfolio.json` (or overridden by the
`RAG_BACKEND` env var). Three options:

- **`local` (default)** — a small embeddings index in `content/.vectors.json`.
  No database, sub-second, ships with your deploy. Build it with `npm run embed`
  (the Vercel build does this automatically). Needs a `GEMINI_API_KEY` to embed.
  Re-index live via Blob (§5b), or commit a fresh `.vectors.json` and push.
- **`filesearch`** — managed Gemini File Search; great for PDFs and large corpora.
  Run `npm run provision-store` (prints `GEMINI_FILE_SEARCH_STORE_NAME` — paste it
  into your env). The store lives on Google's side, so production only needs the
  key + the store name; nothing to host, no Blob required.
- **`none`** — no retrieval. The twin answers from persona + guardrails only, no
  citations. Useful for a pure-personality demo or before you've written anything.

> Want to own your vectors in a real database (Supabase/pgvector, Pinecone,
> Qdrant, Weaviate, Mongo Atlas, Convex…)? That is **not a shipped backend** — it's
> an optional, fork-it-yourself path. The bundled **`/add-vector-db`** Claude Code
> skill scaffolds a `RagBackend` adapter against the existing seam in _your_ fork,
> with _your_ provider. For almost everyone, **local vectors or File Search is the
> right answer** — no database to run.

---

## Post-deploy checklist

- [ ] Site loads on the deployment URL.
- [ ] Chat responds (demo mode if no `OPENROUTER_API_KEY` — that's expected).
- [ ] If RAG is configured, answers include citations.
- [ ] `NEXT_PUBLIC_SITE_URL` matches the live domain.
- [ ] `ADMIN_TOKEN` is set, and you can log in at `/admin` in production.
- [ ] For live config edits: `CONFIG_STORE=github` + `GITHUB_*` set (§5a).
- [ ] For live corpus + re-index: `BLOB_READ_WRITE_TOKEN` set (§5b).
- [ ] For accurate usage caps: `UPSTASH_REDIS_REST_URL` + `_TOKEN` set (§5c, optional).
- [ ] `USAGE_SALT` is a unique value (not the dev default).
- [ ] `USAGE_BYPASS_IPS` is empty in production.
</content>
</invoke>
