# Twinfolio — Build Spec (authoritative contract)

> Deploy your own **AI portfolio**: a personal site with a chat that answers *as you*,
> grounded in your real story via RAG. Open-source, single-tenant, config-driven,
> zero-database by default. Brain = OpenRouter (any model). RAG = Gemini File Search
> (managed, no vector DB). Editing = an `/admin` Studio. Onboarding = a GUI wizard
> **and** bundled Claude Code skills.

This file is the single source of truth for the build. **Leaf modules MUST import from the
frozen foundation below and MUST NOT redefine shared types, edit `package.json`, or touch
files owned by another module.** When in doubt, read this file.

---

## 1. Stack (pinned — do not change)

npm. Next.js 16 (App Router, Turbopack), React 19.2, TypeScript 5.9, Tailwind v4 (CSS-first,
no `tailwind.config`), AI SDK v6 (`ai` + `@ai-sdk/react`), `@openrouter/ai-sdk-provider` (chat
brain), `@google/genai` (File Search RAG), `culori` (theme engine), `@octokit/rest` (git-mode
admin saves). UI = hand-written shadcn-style components (NO radix dependency, for build
robustness). See `package.json` for exact versions.

## 2. The big idea — pluggable adapter spine

```
            /admin Studio  ──────────────────────────────────────────────
            identity · branding · theme · corpus · models · usage · deploy
                    │                    │                    │
          ConfigStore (persist)   RagBackend (retrieve)   (auth: local/owner)
          ─ FileConfigStore       ─ FileSearchBackend      ─ local-only in dev
          ─ GitHubConfigStore     ─ NoneBackend            ─ ADMIN_TOKEN in prod
            (octokit commits)       (keyless demo)
```

Same Studio UI, swap an adapter. The OSS template ships File + GitHub config stores and
FileSearch + None RAG backends. A future SaaS registers Supabase adapters — no rewrite.

## 3. Config model — "git is the database"

- **`twinfolio.json`** (repo root) is the editable source of truth for persona, site, models,
  usage, and projects. Committed to git. The admin edits it via `ConfigStore`.
- **`app/theme.css`** holds only the `:root` + `.dark` token blocks (Theme-Studio-writable).
- **`content/`** holds the RAG corpus (markdown/pdf/txt). Indexed into a Gemini File Search store.
- **Secrets NEVER go in git** — only env vars (`OPENROUTER_API_KEY`, `GEMINI_API_KEY`, `GITHUB_TOKEN`).
- `lib/config` loads `twinfolio.json` (if present) merged over schema defaults + env.

## 4. Graceful degraded / demo mode (CRITICAL for end-to-end testing)

The app MUST run + be testable with **zero API keys**:
- No `OPENROUTER_API_KEY` → `/api/chat` streams a friendly canned "demo mode" reply (still
  streams via AI SDK so the UI works end-to-end).
- No Gemini key / no `GEMINI_FILE_SEARCH_STORE_NAME` → RAG returns `[]`; chat answers from
  persona only, no citations. Never throw.
- No `ADMIN_TOKEN` / git env → admin runs in **local mode** (FileConfigStore writes repo files);
  the deployed admin is gated and shows a setup notice.

## 5. File map + module ownership

Foundation (already written — DO NOT EDIT):
```
package.json  tsconfig.json  next.config.ts  postcss.config.mjs  eslint.config.mjs
components.json  .env.example  twinfolio.json  .gitignore  LICENSE
app/globals.css  app/theme.css  app/layout.tsx
components/theme-provider.tsx
components/ui/{button,card,input,textarea,label,badge,tabs,switch,slider,progress}.tsx
lib/utils.ts
lib/config/schema.ts      # zod TwinfolioConfig + DEFAULTS
lib/config/index.ts       # loads twinfolio.json merged over defaults -> `config`
lib/config/store-types.ts # ConfigStore interface
lib/rag/types.ts          # RagBackend interface + RagChunk + gemini key resolver
lib/types.ts              # shared shapes (Project, etc.)
```

Leaf modules (built by the build workflow — each owns DISJOINT paths):

**A · chat-engine** owns:
```
lib/ai/openrouter.ts          # createOpenRouter provider from config (headers from siteConfig)
lib/ai/system-prompt.ts       # CHAT_PROMPT template -> fills {name}/{role}/{positioning}/{{CONTEXT}}
lib/rag/file-search.ts        # FileSearchBackend: retrieve() via @google/genai grounding chunks
lib/rag/none.ts               # NoneBackend: retrieve() => []
lib/rag/index.ts              # getRagBackend() factory off config.rag.backend
lib/usage/meter.ts            # single-bucket owner-set cap (in-memory + optional file persistence)
app/api/chat/route.ts         # AI SDK v6 createUIMessageStream -> streamText -> response (degrade-safe)
scripts/provision-store.ts    # create File Search store + ingest content/ ; prints store name
scripts/ingest.ts             # add/sync a single file/dir into the store (idempotent by hash)
```

**B · theme-studio** owns:
```
lib/theme/{schema,color,css-generator,apply-theme,shadows,a11y,randomize,presets}.ts
components/theme-studio/*      # ThemeStudio panel + PreviewFrame (live apply via inline vars)
app/api/theme/route.ts         # POST validated ThemePayload -> generateThemeCss -> ConfigStore writes app/theme.css
app/api/theme/generate/route.ts# (optional) LLM vibe->theme via OpenRouter streamObject; degrade to manual
```
Theme writer emits ONLY `:root{}` + `.dark{}` token blocks to `app/theme.css` (globals.css owns
the `@theme inline` mapping + structure). 32 color tokens + `--radius` + `--font-*` + `--shadow-*`.

**C · public-site** owns:
```
app/page.tsx                  # hero + chat
app/projects/page.tsx         # project grid from config.projects
app/projects/[slug]/page.tsx  # project detail
components/chat/*             # ChatSurface (useChat + DefaultChatTransport), CitationStrip, composer
components/site/*             # header, footer, project-card, hero, powered-by badge
```

**D · admin-studio** owns:
```
app/admin/layout.tsx          # Studio shell + nav + auth gate (local-only in dev / OWNER in prod)
app/admin/page.tsx            # dashboard + Setup Completeness meter
app/admin/onboarding/page.tsx # first-run wizard (stepper across the sections)
app/admin/{identity,branding,corpus,models,usage,deploy}/page.tsx
app/admin/theme/page.tsx      # mounts components/theme-studio (owned by B; just imports it)
lib/config/file-store.ts      # FileConfigStore (writes twinfolio.json + app/theme.css locally)
lib/config/github-store.ts    # GitHubConfigStore (octokit createOrUpdateFileContents)
lib/config/get-store.ts       # picks store by env (CONFIG_STORE=file|github)
app/api/config/route.ts       # GET/PUT twinfolio.json via ConfigStore (admin-gated)
app/api/models/route.ts       # cached GET openrouter.ai/api/v1/models -> picker data + presets
lib/auth/admin.ts             # isAdminRequest(): local dev bypass or ADMIN_TOKEN check
```

**E · onboarding-and-docs** owns:
```
.claude/skills/setup-twin/SKILL.md
.claude/skills/add-to-corpus/SKILL.md
.claude/skills/retheme/SKILL.md
.claude/skills/deploy/SKILL.md
.claude/settings.json         # allowlist the skills' bash/tools (workspace-trust gated)
CLAUDE.md                     # agentic onboarding brief (Door A)
README.md                     # quickstart + Deploy-to-Vercel + the "no key needed to test" story
docs/deploy.md  docs/configuration.md  docs/skills.md
content/about.md  content/experience.md  content/projects.md   # example corpus (demo)
```

## 6. Frozen interfaces (import these — do not redefine)

```ts
// lib/rag/types.ts
export type RagChunk = { id: string; sourceName: string | null; content: string; similarity: number | null }
export interface RagBackend { retrieve(query: string, opts?: { topK?: number }): Promise<RagChunk[]> }
export function resolveGeminiApiKey(): string | undefined  // GEMINI_API_KEY ?? GOOGLE_API_KEY ?? GOOGLE_GENERATIVE_AI_API_KEY

// lib/config/store-types.ts
export interface ConfigStore {
  readConfig(): Promise<TwinfolioConfig>
  writeConfig(next: TwinfolioConfig): Promise<void>
  writeThemeCss(css: string): Promise<void>     // writes app/theme.css
}

// lib/config/index.ts  ->  export const config: TwinfolioConfig   (loaded from twinfolio.json + defaults)
// lib/config/schema.ts ->  export type TwinfolioConfig; export const DEFAULT_CONFIG; export const twinfolioConfigSchema (zod)
```

`config` shape (see schema.ts):
```ts
{
  site:    { name, url, tagline, description, social: {github?,linkedin?,x?,email?}, poweredBy: boolean }
  persona: { name, role, shortBio, positioning, guardrails: string[], greeting }
  models:  { default: string, fallbacks: string[], presets: {cheap,balanced,best}, routing: {sort,allow_fallbacks,require_parameters} }
  usage:   { enabled, caps: {siteDailyTokens, siteDailyTurns, perVisitorDailyTurns}, estimate:{simple,complex}, limitMessage }
  rag:     { backend: "filesearch"|"none", storeName, retrievalModel, topK, contentDir }
  projects: Project[]   // lib/types.ts
}
```

## 7. Conventions
- `export const runtime = "nodejs"` on every route that touches @google/genai, fs, or octokit.
- Server-only secrets: read `process.env.*` only in route handlers / server actions / scripts. Never `NEXT_PUBLIC_` a secret.
- AI SDK v6: `convertToModelMessages` is **async** (await it). `streamText` is **not** awaited.
  Client iterates `message.parts` and switches on `part.type`. Return `result.toUIMessageStreamResponse()`
  (or wrap in `createUIMessageStream` to emit `data-citation` parts first).
- OpenRouter model fallbacks/routing go in `providerOptions.openrouter` (`models`, `provider`).
- OpenRouter `/api/v1/models` pricing is per-TOKEN strings — `Number(x) * 1e6` for $/1M display.
- Gemini File Search: create store once (script), persist `GEMINI_FILE_SEARCH_STORE_NAME`; query via
  `generateContent` + `fileSearch` tool; read `candidates[0].groundingMetadata.groundingChunks[].retrievedContext`.
- Theme writer uses `@theme inline` semantics: token VALUES live in `app/theme.css` `:root`/`.dark`;
  the `--color-*` mapping lives in `app/globals.css` (already written).
- Everything degrades; nothing about a missing key should crash a page or the build.
