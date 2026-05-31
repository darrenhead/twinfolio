<div align="center">

# Twinfolio

### Deploy your own AI portfolio.

A personal site with a chat that answers **as you** — grounded in your real story
via RAG. Open-source, config-driven, and **runs with zero API keys** out of the
box (demo mode). Add keys to light up real chat and retrieval. No database
required.

</div>

---

## Why

Static portfolios are read-only. Recruiters, collaborators, and the curious have
questions a page can't answer. Twinfolio turns your story into a **conversational
AI twin**: it chats in your voice, stays grounded in documents *you* provide, and
cites them. You own the keys, the content, and the deploy — for the cost of a few
cents of API usage.

## Features

- **AI chat that answers as you** — streamed, in your persona's voice, via any
  model on [OpenRouter](https://openrouter.ai).
- **Grounded in your real story (RAG)** — [Gemini File Search](https://ai.google.dev/gemini-api/docs/file-search):
  managed retrieval, **no vector database**, with inline citations.
- **Works with no keys** — boots in demo mode so you can see and test the whole
  flow before committing a dollar.
- **`/admin` Studio** — a GUI to edit your identity, branding, corpus, models,
  usage caps, and **theme** (live oklch token editor) — no code.
- **"Git is the database"** — your config (`twinfolio.json`) and theme
  (`app/theme.css`) are plain files; the deployed admin can commit changes back
  to GitHub. No DB to run.
- **Bundled Claude Code skills** — `/setup-twin`, `/add-to-corpus`, `/retheme`,
  `/deploy`: agentic onboarding and maintenance.
- **One-config rebrand** — persona, copy, social links, models, and theme all
  flow from config + tokens.
- **Modern stack** — Next.js 16 (App Router), React 19, AI SDK v6, Tailwind v4,
  TypeScript strict.

## 60-second quickstart

```bash
git clone <your-fork-url> twinfolio
cd twinfolio
npm install
npm run dev
```

Open **http://localhost:3000**. That's it — the site is live in **demo mode**
with **no keys**. The chat replies with a friendly canned (but streamed) message,
the example persona (*Alex Rivers, Product Engineer*) renders, and the example
projects show. Everything works end-to-end so you can explore before configuring.

> Prefer to be walked through it? In Claude Code, run **`/setup-twin`** — it asks
> for your name/role and keys, writes `.env.local`, updates `twinfolio.json`,
> optionally indexes your corpus, and boots the server.

## Go live (add keys)

Copy the env template and fill in what you want:

```bash
cp .env.example .env.local
```

1. **Real chat** — get an [OpenRouter key](https://openrouter.ai/keys) and set
   `OPENROUTER_API_KEY`. Now the chat answers in your persona's voice with a real
   model. (Without it, demo mode.)

2. **Grounded answers (RAG)** — get a [Gemini key](https://aistudio.google.com/apikey),
   set `GEMINI_API_KEY`, then index your corpus:

   ```bash
   npm run provision-store
   ```

   This uploads everything in `content/` to a Gemini File Search store and
   **prints a store name** — paste it into `.env.local` as
   `GEMINI_FILE_SEARCH_STORE_NAME`. Restart `npm run dev` and the twin now cites
   your documents. Add more anytime with `npm run ingest <path>` (or the
   `/add-to-corpus` skill).

Put your real story in **`content/`** (markdown / pdf / txt). The repo ships
example `about.md`, `experience.md`, and `projects.md` so the demo indexes
something real — replace them with yours.

## The `/admin` Studio

Visit **`/admin`** (open with no auth in local dev; gated by `ADMIN_TOKEN` in
production — unlock with a `tw_admin` cookie equal to the token). It's a no-code
control panel:

- **Identity** — name, role, bio, positioning, guardrails, greeting.
- **Branding** — site name, tagline, social links, powered-by badge.
- **Theme** — live oklch token editor with dark mode + a WCAG-AA contrast check;
  writes `app/theme.css`.
- **Corpus** — see and manage what your twin knows.
- **Models** — pick your default model and fallbacks from OpenRouter, with
  cheap/balanced/best presets and live pricing.
- **Usage** — owner-budget caps (daily tokens, turns, per-visitor limits).
- **Deploy** — a setup checklist and completeness meter.

When deployed with git-mode admin (`CONFIG_STORE=github` + a GitHub PAT), saving
in the Studio commits `twinfolio.json` / `app/theme.css` straight to your repo —
which redeploys. That's the whole "no database" trick.

## Bundled Claude Code skills

This repo ships skills in `.claude/skills/` — invoke them as slash commands in
[Claude Code](https://claude.com/claude-code):

| Skill | What it does |
| --- | --- |
| **`/setup-twin`** | Flagship onboarding — makes the repo yours and boots it (works with no keys). |
| **`/add-to-corpus`** | Drop a file, URL, or text into `content/` and re-index it. |
| **`/retheme`** | Redesign the look by editing `app/theme.css` oklch tokens (keeps WCAG AA). |
| **`/deploy`** | Walk the Vercel deploy — env vars, domain, git-mode admin. |

See [`docs/skills.md`](docs/skills.md) to install them as a plugin across all
your projects. *(Skills are prompts — opening the repo runs nothing until you act
on them and accept workspace trust.)*

## Deploy to Vercel

Twinfolio is a standard Next.js app with no database, so deploying is just env
vars + a push:

1. Push your repo to GitHub.
2. Import it at [vercel.com/new](https://vercel.com/new) — Next.js auto-detected.
3. Add env vars (`OPENROUTER_API_KEY`, `GEMINI_API_KEY`,
   `GEMINI_FILE_SEARCH_STORE_NAME`, `NEXT_PUBLIC_SITE_*`, `ADMIN_TOKEN` to unlock
   `/admin`, `USAGE_SALT`). Deploys without them too — that's demo mode.
4. (Optional) Add a custom domain and enable git-mode admin.

Full guide — including the env var table, File Search vs none, and git-mode admin
— in [`docs/deploy.md`](docs/deploy.md).

## Architecture

```
                         ┌───────────────────────────┐
   Visitor ── chat ────▶ │   app/api/chat (AI SDK v6) │
                         └─────────────┬─────────────┘
                                       │
              ┌────────────────────────┼────────────────────────┐
              ▼                        ▼                         ▼
     ┌─────────────────┐     ┌──────────────────┐      ┌────────────────┐
     │  OpenRouter      │     │  RagBackend       │      │  config         │
     │  (the brain —    │     │  ─ FileSearch     │      │  twinfolio.json │
     │   any model)     │     │     (Gemini)      │      │  (persona,      │
     │                  │     │  ─ None (demo)    │      │   site, models) │
     └─────────────────┘     └────────┬─────────┘      └────────────────┘
                                       │
                                  content/  (your story → indexed)

   /admin Studio ──▶ ConfigStore ──▶ twinfolio.json + app/theme.css
                     ─ File (local)      "git is the database"
                     ─ GitHub (deployed, commits via octokit)
```

One Studio UI, swappable adapters: `ConfigStore` (where config persists) and
`RagBackend` (how retrieval happens). The OSS template ships File + GitHub config
stores and FileSearch + None RAG backends.

## Cost

Twinfolio runs on **your** keys, and they're cheap:

- **Indexing your corpus** — roughly **~$0.02** one-time for a typical portfolio.
- **Per chat turn** — roughly **~$0.002** with an efficient default model.
- **Storage** — Gemini File Search storage is **free** at portfolio scale.

Built-in usage caps (in `/admin → Usage`) protect your budget from runaway use.

## Optional

- **Supabase** — *not* required. The default path is database-free. A future
  Supabase adapter can plug into the same `ConfigStore`/`RagBackend` seams for a
  hosted SaaS — no rewrite.
- **Custom domain** — optional; the app works fine on the Vercel URL.

## Tech

Next.js 16 · React 19 · AI SDK v6 (`ai` + `@ai-sdk/react`) ·
`@openrouter/ai-sdk-provider` · `@google/genai` (File Search) · Tailwind v4 ·
`culori` (theme engine) · `@octokit/rest` (git-mode admin) · TypeScript strict.
UI is hand-written shadcn-style components (no radix dependency).

## License

[MIT](LICENSE). Fork it, ship it, make it yours.
