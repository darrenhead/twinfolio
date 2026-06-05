# Contributing to Twinfolio

> **Provided as-is. No support, no guarantees. Fork freely. PRs welcome but not promised a review.**

That line is the whole posture. Twinfolio is a free gift, not a service — it
must not become an unpaid obligation. Fork it, deploy it, change it, ship it.
Open a PR if you want, but don't expect a reply, a roadmap, or maintenance.

This guide exists so that _if_ you do send a change, it has the best chance of
fitting — and so you know what won't.

---

## Run it locally

A standard Next.js app, no database. Three commands to a live site:

```bash
git clone <your-fork-url> twinfolio
cd twinfolio
npm install
npm run dev
```

Open **http://localhost:3000**. With **zero keys** it boots in **demo mode** —
the chat streams a canned reply, the example persona renders, the whole flow
works. Add keys (`OPENROUTER_API_KEY` for real chat, `GEMINI_API_KEY` for RAG)
to light it up. See [`README.md`](README.md) and [`.env.example`](.env.example)
for the full key list.

### Quality gates

Run these before opening a PR. They are the same checks the project holds
itself to:

```bash
npm run lint        # ESLint
npm run typecheck   # tsc --noEmit  (TypeScript is strict — no implicit any)
npm run test        # vitest run
```

Everything must keep working with **no keys set**. Degrade mode is a hard
requirement, not a nicety: a missing key never crashes a route — it falls back
(demo chat, empty retrieval, locked admin in prod).

---

## How it's built — the adapter spine

One Studio UI, swappable adapters behind **two seams**. If you understand these,
you understand the codebase:

- **`ConfigStore`** — where config persists. `twinfolio.json` (persona, site,
  models, usage, projects) and `app/theme.css` are plain files; **"git is the
  database."** `FileConfigStore` writes them on disk locally;
  `GitHubConfigStore` commits them via octokit when deployed
  (`CONFIG_STORE=github` + a GitHub PAT). No database to run.
  See `lib/config/{file,github,get}-store.ts` and `lib/config/store-types.ts`.

- **`RagBackend`** — how retrieval happens. `retrieve(query)` returns grounding
  chunks; a missing backend returns `[]` and the twin answers from persona only.
  Three implementations ship:
  - **`local`** (default) — a small embeddings index in `content/.vectors.json`,
    built with `npm run embed`. No database, sub-second, ships with your deploy.
  - **`filesearch`** — managed Gemini File Search (`npm run provision-store`,
    then `npm run ingest <path>`). Handles PDFs and larger corpora.
  - **`none`** — retrieves nothing; the keyless demo backend.

  Pick the backend with `rag.backend` in `twinfolio.json`. The interface lives in
  `lib/rag/types.ts`; the factory in `lib/rag/index.ts`.

The corpus itself is flat files in `content/` (markdown / txt / pdf), most often
written **by the self-interview** rather than uploaded. The brain is any model
via OpenRouter (AI SDK v6).

When writing code: read `config` from `@/lib/config` in **Server** Components and
pass values to Client Components via props (config is server-only). Put
`export const runtime = "nodejs"` on any route that uses `@google/genai`, `fs`,
or `@octokit/rest`. **Add no new dependencies** to core. Type every prop.

---

## Scope — what a PR may and may not add

Twinfolio is deliberately narrow. It cuts toward one thing: making the twin
_effortlessly, unmistakably you_. A change that pulls it somewhere else won't be
merged — that's not a judgment of the idea, it's just a different product.

### In scope

- The self-interview pipeline (capture → normalize → distill → write → re-index).
- Bounded RAG chat: grounded answers, inline citations, graceful declines.
- The `local` and `filesearch` retrieval backends, and the `RagBackend` /
  `ConfigStore` seams themselves.
- The `/admin` Studio: identity, branding, theme, corpus, models, usage, deploy.
- The public site, theme engine, and bundled Claude Code skills.
- Bug fixes, accessibility (WCAG AA), performance, degrade-mode hardening, docs,
  and tests.

### Out of scope (PRs that add these won't be merged)

- **CRM / lead-capture / visitor analytics.** No contact harvesting, lead
  scoring, CRM sync, or tracking. It contradicts the no-database soul.
- **Multi-tenant or fleet management.** One deployment = one person. No
  accounts, no dashboards over many twins, no orgs.
- **Interviewing other people.** It interviews **you**, to build **your** twin.
  Interviewing / testing / scoring participants, users, or candidates (and any
  ATS / recruiter-screening angle) is a different product.
- **Hosted SaaS, paid tiers, or billing.** It's a free thing you deploy
  yourself, on your own keys.
- **Clone / companion framing.** It's "an AI version of me, trained on my work,"
  always legibly an AI. No para-social / grief / deepfake framing.

When in doubt, re-read **"What it is NOT"** in the [README](README.md#what-it-is-not).

### Adding a vector database

There is **no shipped database backend**, and adding one to core is **not** a
PR we'll take. The `RagBackend` interface is exactly the seam for this: wire your
own provider in **your fork** with the bundled **`/add-vector-db`** Claude Code
skill (`.claude/skills/add-vector-db/SKILL.md`). It scaffolds a `RagBackend`
adapter + an ingest step against the existing seam — Supabase/pgvector, Pinecone,
Qdrant, Weaviate, Mongo Atlas, Convex, your choice. For a portfolio-sized corpus,
the default local vectors (or File Search) is simpler — reach for a DB only if
you specifically want to own and host your embeddings.

---

## Sending a PR

1. Confirm the change is **in scope** and keeps the project **single-tenant** and
   **no-database-by-default**.
2. Make it **degrade with zero keys** — no new required env var, no crash on a
   missing key.
3. Add **no new core dependencies**.
4. Run `npm run lint && npm run typecheck && npm run test` — all green.
5. Fill out the PR template checklist honestly.

That's it. Thanks for looking — and again, **no review is promised**.

---

## License

By contributing, you agree your contributions are licensed under
[AGPL-3.0](LICENSE), the same license as the project. Free to use and self-host;
if you run a **modified** version as a network service, you must offer your source
under the same license. Fork freely.
