# AGENTS.md — Twinfolio, for any coding agent

Twinfolio is a **deploy-your-own AI portfolio**: a personal site whose chat
answers *as the owner*, grounded in their real story via RAG. Open-source,
single-tenant, config-driven, **zero-database by default**, and fully runnable
with **no API keys** (demo mode).

This file is the vendor-neutral entry point. Claude Code reads
[`CLAUDE.md`](CLAUDE.md); every other agent (Cursor, Codex, Copilot, Cline, …)
should read **both this file and `CLAUDE.md`** — the architecture brief there is
agent-agnostic and applies to you too.

## Bundled skills (agent playbooks)

The heavier workflows ship as **agent skills** in `.claude/skills/<name>/SKILL.md`.
Each `SKILL.md` is plain Markdown instructions — the *content is agent-agnostic*,
even though the folder layout, the `/slash` invocation, and the `allowed-tools`
frontmatter are first-class in Claude Code.

| Skill | What it does | How to run it |
| --- | --- | --- |
| `setup-twin` | Make a fresh clone yours — writes `.env.local`, updates `twinfolio.json`, optionally indexes the corpus, boots the dev server. Works with zero keys. | Claude Code: `/setup-twin` · any agent: open `.claude/skills/setup-twin/SKILL.md` and follow it |
| `add-to-corpus` | Drop a file / URL / text into `content/` and re-index it | `/add-to-corpus` · or follow the `SKILL.md` |
| `retheme` | Redesign the oklch theme tokens in `app/theme.css` (keeps WCAG AA) | `/retheme` · or follow the `SKILL.md` |
| `deploy` | Vercel deployment walkthrough (env vars, domain, git-mode admin) | `/deploy` · or follow the `SKILL.md` |
| `add-vector-db` | Scaffold an optional vector-DB RAG backend behind the existing adapter | `/add-vector-db` · or follow the `SKILL.md` |

**To run a skill in a non-Claude-Code agent:** open the matching `SKILL.md`, read
its steps, and execute them — they reference real files (`twinfolio.json`,
`.env.example`, `app/theme.css`) and the npm scripts below. Honor the same
allowlist of bash the skill expects (see `.claude/settings.json` for the
conservative set Claude Code uses).

**No agent at all?** Run `npm run dev` and use the in-app GUI onboarding wizard —
it covers setup end-to-end without any agent or keys.

## Ground rules (every agent, every change)

- **Add no new dependencies.** Everything must keep running keyless (demo mode).
- **`twinfolio.json` is the editable source of truth** (persona, site, models,
  usage, projects). There is no database — "git is the database."
- **Theme** lives in `app/theme.css` (`:root` + `.dark` oklch blocks only).
- **TypeScript is strict.** Run `npm run lint` and `npm run typecheck` before you
  call a change done; `npm test` for the unit suite.
- **Secrets** live only in `.env.local` (gitignored) — never commit them, never
  ship them to the client.

## npm scripts

`npm run dev` · `npm run build` · `npm run start` · `npm run lint` ·
`npm run typecheck` · `npm test` · `npm run embed` (build the default
local-vectors index — embeds via `OPENROUTER_API_KEY`) · `npm run provision-store`
(create + fill a Gemini File Search store) · `npm run ingest <path>` (sync one
file/dir into it).

See [`CLAUDE.md`](CLAUDE.md) for the full architecture (the adapter spine, key
files, degrade-mode contract) and [`docs/skills.md`](docs/skills.md) for the
skills in depth.
