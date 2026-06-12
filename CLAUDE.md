# Twinfolio — agent brief

**Twinfolio is a deploy-your-own AI portfolio.** A personal site whose chat
answers *as the owner*, grounded in their real story via RAG. Open-source,
single-tenant, config-driven, **zero-database by default**. The brain is any
model via OpenRouter; retrieval defaults to local vectors (a JSON index embedded
via the same OpenRouter key — no vector DB), with Gemini File Search (managed)
as the optional alternative;
editing happens in an `/admin` Studio; onboarding is a GUI wizard **and** the
bundled agent skills in this repo (first-class in Claude Code, runnable by any
coding agent — see `AGENTS.md`).

> **First thing to do in a fresh clone: run `/setup-twin`.** It makes the repo
> theirs (writes `.env.local`, updates `twinfolio.json`), optionally indexes the
> example corpus, and boots the dev server — even with no API keys.

## Safety

Opening or cloning this repo **runs nothing**. Code does not execute until you
start it (`npm run dev`) and the bundled skills are just prompts — Markdown
instructions that *you* (the agent) follow, gated behind your agent's workspace
trust. Nothing auto-installs, auto-deploys, or touches secrets on open. Secrets
live only in `.env.local` (gitignored) and are read solely in route handlers,
server actions, and scripts — never shipped to the client.

## Architecture — the adapter spine

One Studio UI, swappable adapters behind two seams:

```
            /admin Studio  ───────────────────────────────────────────
            identity · branding · theme · corpus · models · usage · deploy
                    │                    │                    │
          ConfigStore (persist)   RagBackend (retrieve)   auth: dev | ADMIN_TOKEN
          ─ FileConfigStore       ─ LocalVectorBackend     ─ open in local dev
          ─ GitHubConfigStore       (default)              ─ ADMIN_TOKEN login at
            (octokit commits)     ─ FileSearchBackend        /admin sets tw_admin
                                  ─ NoneBackend (keyless)    cookie
```

- **Config = "git is the database."** `twinfolio.json` (repo root) is the editable
  source of truth for persona, site, models, usage, and projects. The admin edits
  it through a `ConfigStore` — `FileConfigStore` locally, `GitHubConfigStore`
  (octokit commits) when deployed. No database required.
- **Theme** lives in `app/theme.css` — *only* the `:root` and `.dark` oklch token
  blocks. The Theme Studio (and the `/retheme` skill) write those blocks. The
  `@theme inline` mapping that wires tokens to Tailwind lives in `app/globals.css`
  (do not edit).
- **RAG corpus** lives in `content/` (markdown / pdf / txt), indexed by the
  active backend. `RagBackend.retrieve()` returns grounding chunks;
  `LocalVectorBackend` (default) searches `content/.vectors.json` (embedded via
  the OpenRouter key), `FileSearchBackend` queries a Gemini File Search store,
  `NoneBackend` returns `[]`.
- **Brain** is OpenRouter via the AI SDK v6 — any model id, with fallbacks/routing
  set in `providerOptions.openrouter`.

## Key files

| Path | What it is | Owner |
| --- | --- | --- |
| `twinfolio.json` | Editable config (persona, site, models, usage, projects) | foundation |
| `lib/config/schema.ts` | Zod `TwinfolioConfig` + `DEFAULT_CONFIG` | foundation (do not edit) |
| `lib/config/index.ts` | Loads `twinfolio.json` over defaults → `config` (server-only) | foundation (do not edit) |
| `lib/config/store-types.ts` | `ConfigStore` interface | foundation (do not edit) |
| `lib/rag/types.ts` | `RagBackend`, `RagChunk`, `resolveGeminiApiKey()` | foundation (do not edit) |
| `lib/types.ts` | Shared shapes (`Project`, `CitationData`, …) | foundation (do not edit) |
| `app/theme.css` | Theme tokens (`:root` + `.dark`) — Theme-Studio-writable | foundation values, theme-studio writes |
| `app/globals.css` | `@theme inline` mapping + Tailwind imports | foundation (do not edit) |
| `lib/ai/*`, `lib/rag/*`, `lib/usage/*`, `app/api/chat/route.ts` | Chat engine + RAG + meter | chat-engine |
| `lib/theme/*`, `components/theme-studio/*`, `app/api/theme/*` | Theme engine + Studio | theme-studio |
| `app/page.tsx`, `app/projects/*`, `components/chat/*`, `components/site/*` | Public site | public-site |
| `app/admin/*`, `lib/config/{file,github,get}-store.ts`, `app/api/config`, `app/api/models`, `lib/auth/admin.ts` | Admin Studio | admin-studio |
| `content/*.md`, `.claude/skills/*`, `docs/*`, `README.md`, `CLAUDE.md` | Corpus + onboarding + docs | onboarding-and-docs |

## npm scripts

- `npm run dev` — start the dev server (Turbopack) at http://localhost:3000.
- `npm run build` / `npm run start` — production build / serve.
- `npm run lint` — ESLint. `npm run typecheck` — `tsc --noEmit`.
- `npm run embed` — build the local-vectors index (`content/.vectors.json`) from
  `content/`. Requires `OPENROUTER_API_KEY`; skips cleanly without it. Also runs
  at deploy build time (`npm run vercel-build`).
- `npm run provision-store` — create a Gemini File Search store, ingest everything
  in `content/`, and persist the store name (`rag.storeName` in `twinfolio.json`;
  `GEMINI_FILE_SEARCH_STORE_NAME` overrides). Requires a Gemini key.
- `npm run ingest <path>` — add/sync a single file or directory into the store
  (idempotent by content hash).

## Degrade mode (never crash on a missing key)

The app is fully runnable and testable with **zero** keys — this is a hard
requirement, not a nicety:

- No `OPENROUTER_API_KEY` → `/api/chat` streams a friendly canned "demo mode"
  reply (still via the AI SDK stream, so the UI works end-to-end). The local
  backend also can't embed without it, so RAG returns `[]`.
- No key for the active RAG backend (OpenRouter for local; Gemini key + store
  name for File Search) → RAG returns `[]`; the twin answers from persona only,
  no citations. Never throws.
- No `ADMIN_TOKEN` → `/admin` is open only in local dev; locked in prod (FileConfigStore
  writes repo files); the deployed admin is gated and shows a setup notice.

When writing code here: read `config` from `@/lib/config` in **Server**
Components and pass values to Client Components via props (config is server-only).
Put `export const runtime = "nodejs"` on any route that uses `@google/genai`,
`fs`, or `@octokit/rest`. Add no new dependencies. TypeScript is strict — type
every prop, no implicit `any`. Everything must degrade.

## Bundled skills

In `.claude/skills/` (invoke as slash commands in Claude Code, or open the
`SKILL.md` and follow it in any other agent):

- **`/setup-twin`** — flagship onboarding; makes the repo yours and boots it.
- **`/add-to-corpus`** — drop a file/url/text into `content/` and re-index it.
- **`/retheme`** — redesign the oklch tokens in `app/theme.css` (keeps WCAG AA).
- **`/deploy`** — Vercel deployment walkthrough (env vars, domain, git-admin).

See `docs/skills.md` for running them in other agents + installing as a Claude
Code plugin across projects, and `AGENTS.md` for the vendor-neutral entry point.
