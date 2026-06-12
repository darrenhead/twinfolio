# Self-hosting Twinfolio

Twinfolio is a standard Next.js 16 app with **no database**. You don't need
Vercel — any host that can run Node 20+ can serve it. This guide covers running
it locally, self-hosting on your own Node host, the no-database persistence
model (and its honest limits), a short Docker note, and what degrades when you
run with no keys.

> Deploying to Vercel specifically? See [`docs/deploy.md`](deploy.md) — it has
> the one-click import, the full env var table, and git-mode admin. This doc is
> for **everything else**: your laptop, a VPS, a container, a Node PaaS.

---

## 1. Local only (your laptop, no keys)

The fastest path. Nothing required, nothing to sign up for.

```bash
git clone <your-fork-url> twinfolio
cd twinfolio
npm install
npm run dev
```

Open **http://localhost:3000**. The site runs in **demo mode**: the chat streams
a friendly canned reply, the example persona renders, and the whole flow works
end-to-end so you can explore before configuring anything.

In local dev (`npm run dev`), `/admin` is **open** without a token, and the
Studio writes directly to your repo files (`twinfolio.json`, `app/theme.css`,
`content/`). This is the right setup for editing your twin on one machine.

To light up real chat and grounded answers, copy the env template and add keys:

```bash
cp .env.example .env.local
```

- `OPENROUTER_API_KEY` → real chat in your persona's voice (any model id) —
  **and** the embeddings for the default local-vectors backend.
- `GEMINI_API_KEY` (optional) → the Gemini File Search backend + the voice
  interview.

Then build the retrieval index for the default local-vectors backend (it embeds
through your OpenRouter key):

```bash
npm run embed          # writes content/.vectors.json
```

`.env.local` is gitignored — secrets stay on your machine, never in the repo.

---

## 2. Self-host on any Node 20+ host

Twinfolio builds to a normal Next.js production server. On a VPS, a bare-metal
box, or a Node PaaS (Render, Railway, Fly, a Docker host, etc.):

```bash
npm ci                 # install exact deps
npm run build          # next build
npm run start          # serves on $PORT (default 3000)
```

Put a reverse proxy (nginx/Caddy) in front for TLS if your host doesn't provide
it. Set environment variables **on the host** (your platform's env settings, a
systemd unit, a `.env` loaded by your process manager) — not in a committed
file. Every key is read **only** on the server (route handlers, server actions,
scripts) and is never shipped to the browser.

### Env vars worth setting in production

Nothing is required — the app boots in demo mode with none of these — but to run
a real twin you'll typically set:

| Variable | Why |
| --- | --- |
| `OPENROUTER_API_KEY` | Real chat (otherwise demo mode) + local-RAG embeddings (`npm run embed`). |
| `GEMINI_API_KEY` | Only for the Gemini File Search backend + the voice interview. |
| `ADMIN_TOKEN` | **Required to reach `/admin` in production.** Long random value; then open `/admin` and enter it as the password (the login sets a session cookie). Without it, `/admin` is locked in prod. |
| `NEXT_PUBLIC_SITE_URL` | Your real domain, so canonical URLs and metadata are correct. |
| `USAGE_SALT` | Unique value (not the dev default) — salts visitor quota keys. |

If you use **Gemini File Search** instead of local vectors, also set
`GEMINI_FILE_SEARCH_STORE_NAME` (the store lives on Google's side — nothing to
host). See the full reference in [`.env.example`](../.env.example) and the table
in [`docs/deploy.md`](deploy.md#environment-variables); names must match exactly.

> **Build with the index baked in.** If you ship local vectors with your build,
> run `npm run embed` before `npm run build` (or use the bundled
> `npm run vercel-build`, which does `embed && next build`) — with
> `OPENROUTER_API_KEY` available at build time. `embed` is build-safe: with no
> OpenRouter key it warns and exits 0 rather than failing the build.

---

## 3. The no-database persistence model

Twinfolio has two pieces of mutable state, and **neither needs a database**:

### Config → `twinfolio.json` (a committed file)

`twinfolio.json` at the repo root is the editable source of truth for persona,
site, branding, models, usage caps, the interview, and projects. (`app/theme.css`
holds your theme tokens the same way.) The live config is merged at server load:

```
env overrides  >  twinfolio.local.json  >  twinfolio.json  >  built-in defaults
```

How the **deployed** admin changes it depends on your store
([`lib/config/get-store.ts`](../lib/config/get-store.ts)):

- **`FileConfigStore`** (default) writes the repo files on disk. This works in
  local dev and on a host with a **persistent, writable disk** — the Studio saves
  land in `twinfolio.json` / `app/theme.css` on that disk. (Note: a server
  restart re-reads config, but ephemeral/serverless filesystems don't persist
  between deploys.)
- **`GitHubConfigStore`** (`CONFIG_STORE=github` + a GitHub PAT) commits edits
  straight back to your repo via the GitHub API, which then triggers a redeploy.
  This is the "git is the database" path — the one to use on a host where the
  filesystem is read-only or ephemeral. Needs:

  ```
  CONFIG_STORE=github
  GITHUB_TOKEN=<fine-grained PAT, Contents: Read & Write>
  GITHUB_OWNER=<you-or-org>
  GITHUB_REPO=<repo>
  GITHUB_BRANCH=main
  ```

### Corpus → flat files in `content/` + `content/.vectors.json`

Your knowledge is plain files in `content/` (markdown / txt / pdf). With the
default **local-vectors** backend, `npm run embed` chunks and embeds them (via
your OpenRouter key) into a single JSON index, `content/.vectors.json`. At chat
time the backend loads that index and runs an in-memory cosine top-K —
sub-second, no DB, no LLM in the retrieval path.

Two ways to persist corpus changes on a deployed site:

- **Commit the docs, rebuild the index at build time.** Edit `content/`, commit,
  and run `npm run embed` as part of your build (with `OPENROUTER_API_KEY` set)
  so the index regenerates from the committed docs. This is the
  zero-extra-service path and works on any host. (`content/.vectors.json` is
  gitignored in the upstream repo — sites published via the onboarding wizard
  track it as a baseline; if you want it in git from a direct clone, use
  `git add -f content/.vectors.json` once, after which it stays tracked.)
- **Vercel Blob for runtime writes.** Set `BLOB_READ_WRITE_TOKEN` and the corpus
  store + vectors store move to Blob ([`lib/rag/vectors-file.ts`](../lib/rag/vectors-file.ts),
  [`lib/rag/corpus-store.ts`](../lib/rag/corpus-store.ts)). The deployed admin can
  then add files and **Re-index live with no redeploy**. (Vercel Blob is an HTTP
  API — you can use it from a non-Vercel host too; it just needs the token.)

### Honest limits of the deployed admin

The Studio is fully writable in **local dev**. On a **deployed** site, what it
can do depends on what you've wired up:

| You set up… | Config edits (`twinfolio.json` / theme) | Corpus add + Re-index |
| --- | --- | --- |
| Nothing | **Read-only** — change via repo + redeploy | **Read-only** — change via repo + redeploy |
| Git-mode admin (`CONFIG_STORE=github`) | ✅ commits to the repo → redeploy | still needs Blob to re-index live |
| Vercel Blob (`BLOB_READ_WRITE_TOKEN`) | uses FileConfigStore (needs writable disk) | ✅ writes corpus + vectors, no redeploy |
| Writable persistent disk | ✅ FileConfigStore writes files | ✅ re-index writes to disk |

Re-indexing in production requires Blob **or** a writable disk
(`canWriteVectors()` = Blob, or dev). Without **either** git-mode admin or a
writable disk, the deployed `/admin` is effectively **read-only**: make changes
in your repo (`content/`, `npm run embed`, commit) and redeploy. That's not a
bug — it's the no-database trade-off, stated plainly.

The recommended deployed combo for a fully editable twin with no database:
**git-mode admin** (config commits) **+ Vercel Blob** (corpus/vectors at
runtime).

---

## 4. Docker

Twinfolio runs in a container like any Next.js app. Two things to get right:

1. **Standalone output.** The default `next.config.ts` does **not** set
   standalone output, so add it for a small runtime image:

   ```ts
   // next.config.ts
   const nextConfig: NextConfig = {
     output: "standalone",
   };
   ```

   `next build` then emits `.next/standalone` with a self-contained
   `server.js`.

2. **Env at runtime, content with the image.** Pass secrets as runtime env (not
   baked into layers). Ship `content/` **in the image** and build the index
   during the image build — the sketch below runs `npm run embed` in the build
   stage, which needs `OPENROUTER_API_KEY` available then (a build secret or
   `--build-arg`; without it the image ships index-less but still boots). Or
   **mount a volume** for `content/` if you want to edit on the host. For
   runtime corpus writes without a redeploy, set `BLOB_READ_WRITE_TOKEN` instead
   of relying on the container filesystem (containers are usually ephemeral).

Sketch:

```dockerfile
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run embed && npm run build      # embed is build-safe with no key

FROM node:20-alpine AS run
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build /app/content ./content
EXPOSE 3000
CMD ["node", "server.js"]
```

Run it with env at runtime:

```bash
docker run -p 3000:3000 \
  -e OPENROUTER_API_KEY=... \
  -e GEMINI_API_KEY=... \
  -e ADMIN_TOKEN=... \
  -e NEXT_PUBLIC_SITE_URL=https://you.example.com \
  twinfolio
```

---

## 5. What degrades with no keys

Twinfolio is designed to **never crash on a missing key** — every absent key
degrades to a sensible default:

| Missing | Behavior |
| --- | --- |
| `OPENROUTER_API_KEY` | **Demo mode** — chat streams a friendly canned reply (still through the real stream, so the UI works end-to-end). No real model calls, and `npm run embed` skips the local index (no citations) until the key is set. |
| `GEMINI_API_KEY` (File Search backend) | File Search retrieval returns nothing — the twin answers **from persona only**, no citations. Never throws. The voice interview (Gemini Live) is hidden until a key is set; local RAG is unaffected. |
| Store name (File Search backend — `rag.storeName` empty and no `GEMINI_FILE_SEARCH_STORE_NAME`) | No store to query → no retrieval, no citations. |
| `ADMIN_TOKEN` (production) | `/admin` is **locked** in production. (In local dev it's open without a token.) |
| `CONFIG_STORE` / `GITHUB_*` | Git-mode admin off → deployed config edits go through the repo + redeploy. |
| `BLOB_READ_WRITE_TOKEN` | No runtime corpus/vectors writes → change `content/` in the repo and rebuild (the build re-embeds the index). |
| `USAGE_SALT` | Falls back to the dev default (set a unique value in production). |

You can stand the whole site up with **zero** of these, confirm it works, then
add keys one at a time.

---

## Where things live

| Path | What |
| --- | --- |
| [`twinfolio.json`](../twinfolio.json) | Editable config (persona, site, models, usage, projects). |
| [`app/theme.css`](../app/theme.css) | Theme tokens — written by the Theme Studio / `/retheme`. |
| [`content/`](../content) | Your corpus (markdown / txt / pdf). |
| `content/.vectors.json` | Local-vectors index — built by `npm run embed` (OpenRouter key), regenerated at build time. Gitignored upstream; tracked in wizard-published repos. |
| [`.env.example`](../.env.example) | Every env var, annotated. Copy to `.env.local` in dev. |
| [`lib/rag/`](../lib/rag) | The `RagBackend` seam: `local-vector`, `file-search`, `none`. |
| [`lib/config/`](../lib/config) | The `ConfigStore` seam: file vs. GitHub. |

For a vector database backend (Supabase/pgvector, Pinecone, Qdrant, …) in your
own fork, see the **`/add-vector-db`** skill — that's an optional, opt-in path
behind the same `RagBackend` seam, not a shipped core feature. For almost
everyone, **local vectors** (default) or **Gemini File Search** is the right
choice.
