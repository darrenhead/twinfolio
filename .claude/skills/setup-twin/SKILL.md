---
name: setup-twin
description: >-
  Flagship agentic onboarding for a fresh Twinfolio clone. Use when the user
  says "/setup-twin", "set up my twin", "onboard me", "get this running", or has
  just cloned the repo and wants to turn the demo persona (Alex Rivers) into
  their own AI portfolio. Walks them through identity, keys, and first boot — and
  works end-to-end even with NO keys (demo mode).
allowed-tools: Read Edit Write Bash(npm run *) Bash(node *) Bash(git status) Bash(git rev-parse *)
---

# Set up your Twinfolio

You are onboarding the user to **Twinfolio** — a config-driven AI portfolio that
chats *as them*, grounded in their story via RAG. Your job is to make the repo
*theirs* and get a dev server running. Be friendly, fast, and concrete. The app
**must** boot with zero keys (demo mode), so never block on a key being present.

## 0. Orient (dynamic context)

Run these to ground yourself before talking to the user:

```bash
node --version          # confirm Node 20+ (Twinfolio needs Node 20+)
git status --short       # show what's dirty so edits are intentional
```

Then read the current state of the repo so you edit, never clobber:

- `Read twinfolio.json` — the editable source of truth (persona, site, models, projects).
- `Read .env.example` — the full list of supported env vars (copy values from here, never invent new names).

If `.env.local` already exists, `Read` it and treat it as the base — merge, don't overwrite.

## 1. Ask the user (one short round)

Collect, in a single friendly message (all optional — they can skip any):

1. **Persona name** (e.g. "Sam Lee") and **role** (e.g. "Staff Engineer"). Default: keep "Alex Rivers / Product Engineer".
2. **OpenRouter API key** — powers the chat brain. Get one at https://openrouter.ai/keys. Without it, chat runs in demo mode (still streams, still works).
3. **Gemini API key** (optional) — powers RAG retrieval over `content/`. Get one at https://aistudio.google.com/apikey. Without it, the twin answers from the persona alone, no citations.
4. **Site name** and **public URL** (optional) — defaults to "Twinfolio" / `http://localhost:3000`.

Make clear: **nothing is required.** They can hit enter through all of it and still get a working site.

## 2. Write `.env.local`

Create `.env.local` (it is gitignored — secrets never go in git). Start from
`.env.example`'s key names exactly. Fill only what the user gave you; leave the
rest blank. Example shape:

```
OPENROUTER_API_KEY=<their key or blank>
GEMINI_API_KEY=<their key or blank>
GEMINI_FILE_SEARCH_STORE_NAME=
NEXT_PUBLIC_SITE_NAME=<site name or Twinfolio>
NEXT_PUBLIC_SITE_URL=http://localhost:3000
USAGE_SALT=twinfolio-dev-salt-change-me
# ADMIN_TOKEN only matters for a DEPLOYED site (gates /admin). Local dev is open.
# ADMIN_TOKEN=<long random value, set later when deploying>
```

Use `Write` for a new file or `Edit` to merge into an existing one. Do **not**
add env var names that aren't in `.env.example`.

## 3. Update `twinfolio.json`

`Edit` `twinfolio.json` to replace the demo identity with theirs (only the
fields they supplied):

- `persona.name`, `persona.role` — their name and role.
- `persona.shortBio` — a one/two-sentence first-person bio if they gave one; otherwise leave a clear placeholder.
- `persona.greeting` — e.g. `"Hey — I'm <name>'s AI twin. Ask me about my work, projects, or background."`
- `site.name`, `site.url`, `site.social.email`, `site.social.github` — if provided.

Keep the JSON valid. Don't touch `models`, `usage`, or `rag` unless asked — the
defaults are sensible. Leave `projects` as-is for now (they can edit later in
`/admin` or by hand).

## 4. (If Gemini key given) offer to index the corpus

The repo ships an example corpus in `content/` (`about.md`, `experience.md`,
`projects.md`). If — and only if — the user provided a Gemini key, offer to
build the File Search store:

```bash
npm run provision-store
```

This creates a Gemini File Search store, uploads everything in `content/`, and
**prints a store name**. Take that printed value and `Edit` `.env.local` to set
`GEMINI_FILE_SEARCH_STORE_NAME=<printed value>`. Tell the user this is the one
manual copy step (the script can't write their secrets file for them mid-run).

If no Gemini key: skip this entirely and explain RAG is off for now — they can
run `/setup-twin` again or `npm run provision-store` later once they add a key.

## 5. Boot it

Start the dev server:

```bash
npm run dev
```

Tell them to open **http://localhost:3000**. Confirm what they'll see based on
what they configured:

- No keys → working site, chat replies in **demo mode** (canned but streamed).
- OpenRouter key → real chat in their persona's voice.
- + Gemini key + provisioned store → grounded answers with citations.

## 6. Hand off

Point them at next steps:

- **Edit content**: drop real markdown/PDF/txt into `content/`, then `/add-to-corpus` (or `npm run ingest <path>`).
- **Make it yours visually**: `/retheme` to redesign the look, or edit `app/theme.css`.
- **Tune everything in a GUI**: visit `/admin` (the Studio — open locally with no auth).
- **Go live**: `/deploy` for the Vercel walkthrough.

Keep the final summary tight: what you changed (`.env.local`, `twinfolio.json`),
whether the store was provisioned, and the one URL to open.
