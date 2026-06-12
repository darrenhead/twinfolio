# Configuration reference

Twinfolio is config-driven. Two files (plus your corpus) define everything:

- **`twinfolio.json`** (repo root) — the editable, git-committed source of truth
  for persona, site, models, usage, and projects. Edit by hand, or visually in
  the `/admin` Studio.
- **`app/theme.css`** — the visual design tokens (`:root` + `.dark` oklch blocks).
  Edit by hand, with the `/retheme` skill, or in the Theme Studio.
- **`content/`** — the RAG corpus (markdown / pdf / txt) indexed by the active
  retrieval backend (local vectors by default, or Gemini File Search).

Precedence, highest wins: **env overrides → `twinfolio.json` → built-in defaults**
(`DEFAULT_CONFIG` in `lib/config/schema.ts`). A missing or invalid `twinfolio.json`
falls back to defaults — the app never crashes on config.

---

## `twinfolio.json`

The full shape is validated by the Zod schema in `lib/config/schema.ts`. Every
field below maps 1:1 to that schema.

### `site`

| Field | Type | Description |
| --- | --- | --- |
| `site.name` | string | Site/brand name (header, metadata). Overridable via `NEXT_PUBLIC_SITE_NAME`. |
| `site.url` | string | Canonical public URL. Overridable via `NEXT_PUBLIC_SITE_URL`. |
| `site.tagline` | string | Short tagline (hero). |
| `site.description` | string | Longer description (hero + metadata). |
| `site.social.github` | string? | GitHub profile URL. |
| `site.social.linkedin` | string? | LinkedIn profile URL. |
| `site.social.x` | string? | X/Twitter profile URL. |
| `site.social.email` | string? | Contact email. |
| `site.poweredBy` | boolean | Show the "powered by Twinfolio" badge. |

### `persona`

The identity and voice of your twin. This is what the chat *is*.

| Field | Type | Description |
| --- | --- | --- |
| `persona.name` | string | Your name. Overridable via `PERSONA_NAME`. |
| `persona.role` | string | Your role/title. Overridable via `PERSONA_ROLE`. |
| `persona.shortBio` | string | One/two-sentence bio (hero + system prompt). |
| `persona.positioning` | string | Free-text voice & positioning rules injected into the system prompt — tone, how to lead, what to emphasize. Overridable via `PERSONA_POSITIONING`. |
| `persona.guardrails` | string[] | Hard rules the twin must follow (e.g. "never fabricate employers or dates"). Each is fed into the prompt. |
| `persona.greeting` | string | First message shown in the chat. |

### `models`

OpenRouter model selection and routing.

| Field | Type | Description |
| --- | --- | --- |
| `models.default` | string | Default model id (any OpenRouter id). Overridable via `OPENROUTER_MODEL`. |
| `models.fallbacks` | string[] | Models to fall back to (passed in `providerOptions.openrouter.models`). |
| `models.routing.sort` | `"price" \| "throughput" \| "latency"`? | OpenRouter provider sort preference. |
| `models.routing.allow_fallbacks` | boolean | Allow OpenRouter to use fallback providers. |
| `models.routing.require_parameters` | boolean | Require providers to support all requested parameters. |

### `usage`

Owner-budget protection. Twinfolio runs on *your* keys, so caps stop runaway use.

| Field | Type | Description |
| --- | --- | --- |
| `usage.enabled` | boolean | Master switch for usage limits. Overridable via `USAGE_LIMIT_ENABLED`. |
| `usage.caps.siteDailyTokens` | number | Total tokens/day across the whole site. |
| `usage.caps.siteDailyTurns` | number | Total chat turns/day across the site. |
| `usage.caps.perVisitorDailyTurns` | number | Chat turns/day per visitor. |
| `usage.estimate.simple` | number | Token estimate for a simple turn (pre-flight budgeting). |
| `usage.estimate.complex` | number | Token estimate for a complex turn. |
| `usage.limitMessage` | string | Message shown when a cap is hit. |

### `rag`

Retrieval configuration.

| Field | Type | Description |
| --- | --- | --- |
| `rag.backend` | `"local" \| "filesearch" \| "none"` | Retrieval backend (default `local`). Overridable via `RAG_BACKEND`. |
| `rag.storeName` | string | Gemini File Search store name. Saved here automatically when the app provisions a store, so deploys and second machines reuse it; `GEMINI_FILE_SEARCH_STORE_NAME` overrides it. |
| `rag.embeddingModel` | string | Embedding model for the local backend (an OpenRouter model id; default `openai/text-embedding-3-small`). Changing it requires a re-index. |
| `rag.retrievalModel` | string | Model used for File Search retrieval/grounding. Overridable via `RAG_RETRIEVAL_MODEL`. |
| `rag.topK` | number | How many passages to retrieve per query. |
| `rag.contentDir` | string | Directory holding the corpus (default `content`). |

### `projects`

An array of project entries (shape from `lib/types.ts`). Rendered on
`/projects` and `/projects/[slug]`.

| Field | Type | Description |
| --- | --- | --- |
| `slug` | string | URL-safe, kebab-case, stable. The `/projects/[slug]` permalink + React key. |
| `name` | string | Project name. |
| `description` | string | ~160 chars, shown on the card and detail header. |
| `tags` | string[] | 2–5 stack/topic chips. |
| `links.live` | string? | Live URL. |
| `links.repo` | string? | Repo URL. |
| `year` | number? | Year. |
| `status` | `"live" \| "archived" \| "wip"`? | Status badge. |
| `caseStudy.problem` | string | (Optional case study) the problem. |
| `caseStudy.approach` | string | The approach. |
| `caseStudy.outcome` | string | The outcome. |
| `caseStudy.learning` | string? | A takeaway. |
| `iconPath` | string? | Path under `/public`; otherwise an initials chip is shown. |

---

## Environment variables

All env vars are optional — each absent value degrades gracefully. Copy
`.env.example` to `.env.local` (gitignored) and fill what you need. Read-only in
route handlers, server actions, and scripts — never shipped to the client unless
`NEXT_PUBLIC_`-prefixed.

### Chat brain (OpenRouter)

| Variable | Description |
| --- | --- |
| `OPENROUTER_API_KEY` | OpenRouter key. Absent → chat runs in demo mode (canned, streamed). |
| `OPENROUTER_MODEL` | Override `models.default`. |

### RAG (retrieval)

The default `local` backend embeds via `OPENROUTER_API_KEY` (the chat key) — no
Gemini key needed. The Gemini variables below only matter for the optional File
Search backend (and the voice interview).

| Variable | Description |
| --- | --- |
| `GEMINI_API_KEY` | Gemini key — File Search backend + voice interview. Also recognized: `GOOGLE_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY` (see `resolveGeminiApiKey()`). Absent → no File Search retrieval. |
| `GEMINI_FILE_SEARCH_STORE_NAME` | Overrides `rag.storeName` (which the app fills when it provisions a store). |
| `RAG_BACKEND` | `local` (default), `filesearch`, or `none`. |
| `RAG_RETRIEVAL_MODEL` | Override `rag.retrievalModel`. |

### Public identity (safe to expose)

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_SITE_NAME` | Overrides `site.name`. |
| `NEXT_PUBLIC_SITE_URL` | Overrides `site.url` — set to your real domain in production. |

### Persona overrides

| Variable | Description |
| --- | --- |
| `PERSONA_NAME` | Overrides `persona.name`. |
| `PERSONA_ROLE` | Overrides `persona.role`. |
| `PERSONA_POSITIONING` | Overrides `persona.positioning`. |

### Admin & usage

| Variable | Description |
| --- | --- |
| `ADMIN_TOKEN` | **Gates `/admin` in production.** Set a long random value, then open `/admin` and enter it as the password — the login sets a session cookie for you. Unset → `/admin` is open in local dev (`NODE_ENV=development`) and locked everywhere else. |
| `OWNER_EMAIL` | Reserved owner identifier / usage-cap bypass. Does **not** gate `/admin`. |
| `USAGE_LIMIT_ENABLED` | Set to `false` to disable usage caps; anything else (or unset) keeps the config value. |
| `USAGE_SALT` | Salts visitor-quota keys. Rotate to reset all in-flight quotas (abuse valve). |
| `USAGE_BYPASS_IPS` | Comma-separated IPs that bypass visitor caps (dev convenience). |

### Git-mode admin (optional)

The one-click **Connect GitHub** button (`/admin` → Deploy) needs none of these
— it works with zero config. They exist for the manual PAT path and for forks:

| Variable | Description |
| --- | --- |
| `GITHUB_OAUTH_CLIENT_ID` | Optional override of the baked-in public client id behind **Connect GitHub** (set it to use your own OAuth App). |
| `CONFIG_STORE` | `file` (default, local edits) or `github` (commit edits via the GitHub API — the PAT path). |
| `GITHUB_TOKEN` | Fine-grained PAT with **Contents: Read & Write** on the repo. |
| `GITHUB_OWNER` | Repo owner. |
| `GITHUB_REPO` | Repo name. |
| `GITHUB_BRANCH` | Branch to commit to (default `main`). |

---

## How config is loaded

`lib/config/index.ts` deep-merges `twinfolio.json` over `DEFAULT_CONFIG`,
validates the result with Zod, then applies env overrides, and exports the live
`config` object. **`lib/config/index.ts` reads the filesystem at load time, so it
is server-only** — import `config` in Server Components and pass values down to
Client Components as props. Never import it from a Client Component.

To edit config programmatically (e.g. from the admin API), go through the
`ConfigStore` interface (`lib/config/store-types.ts`) — `FileConfigStore` locally
or `GitHubConfigStore` when deployed — rather than writing files directly.
