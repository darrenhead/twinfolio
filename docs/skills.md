# Bundled agent skills

Twinfolio ships its heavier workflows — onboarding, adding knowledge, retheming,
deploying — as **agent skills** in `.claude/skills/`. They're first-class slash
commands in [Claude Code](https://claude.com/claude-code), and the instructions
are agent-agnostic: **any coding agent can run them** (open the relevant
`SKILL.md` and follow it — see [`AGENTS.md`](../AGENTS.md)).

> **Skills are prompts.** Each `SKILL.md` is Markdown instructions an agent
> follows — opening this repo executes nothing. They only run when you invoke
> them and after you accept the workspace trust prompt. The allowlist in
> `.claude/settings.json` keeps Claude Code's bash to a conservative set
> (`npm run dev/build/lint/typecheck/provision-store/ingest`, `node --version`,
> `git status`).

## The skills

### `/setup-twin`

The flagship onboarding (Door A). It reads `twinfolio.json` and `.env.example`,
asks for your persona name/role and optional keys (OpenRouter for chat + local
RAG, Gemini for File Search + voice), writes `.env.local`, updates
`twinfolio.json` with your identity, removes the sample corpus, optionally
builds the retrieval index (`npm run embed`), and boots `npm run dev`.
**Works with no keys** — drops you into demo mode end-to-end.

> Run this first in a fresh clone.

### `/add-to-corpus`

Hand it a file path, a URL, or a block of text. It lands the material as a clean
file in `content/`, re-indexes it for your backend (`npm run embed` for local
vectors, `npm run ingest <path>` for File Search — that script skips unchanged
files by hash), and confirms what the twin now knows. If RAG isn't configured
yet, it saves the file for later.

### `/retheme`

Describe a vibe ("warmer", "brutalist", "editorial"), and it edits the `:root`
and `.dark` oklch tokens in `app/theme.css` — the same engine the `/admin` Theme
Studio uses — while holding **WCAG AA** contrast. It keeps light and dark modes
in sync.

### `/deploy`

Walks the Vercel deployment: push to GitHub, import, set env vars, optional
custom domain and git-mode admin. It references `docs/deploy.md` as the canonical
checklist.

## How skills work

A skill is a directory under `.claude/skills/<name>/` containing a `SKILL.md`
with YAML frontmatter and a Markdown body:

```markdown
---
name: setup-twin
description: When to use this skill (the agent reads this to decide to invoke it).
allowed-tools: Read Edit Write Bash(npm run *) Bash(git status)
---

# Step-by-step instructions the agent follows…
```

- **`name`** — the slash command (`/setup-twin`).
- **`description`** — *when* to use it; this is what the agent matches against.
- **`allowed-tools`** — optional tool scoping (read by Claude Code).
- **Body** — concrete steps referencing real files and the npm scripts.

In Claude Code, a skill is auto-suggested when your request matches its
`description`, or you invoke it explicitly by name (`/setup-twin`).

## Use with any coding agent

The `.claude/skills/` format is Claude Code's, but the **instructions inside each
`SKILL.md` are agent-agnostic**. In Cursor, Codex, Copilot, Cline, or any other
coding agent: open the relevant `.claude/skills/<name>/SKILL.md`, read its steps,
and have the agent follow them — they reference real files and npm scripts that
exist regardless of agent. [`AGENTS.md`](../AGENTS.md) at the repo root points any
agent at these playbooks. (There's no `/slash` shortcut outside Claude Code, and
you enforce your own agent's tool permissions — the `allowed-tools` line is just a
hint elsewhere.)

## Install as a Claude Code plugin (across projects)

The skills are useful beyond this repo (e.g. maintaining several Twinfolio sites).
You can package `.claude/skills/` as a Claude Code **plugin** and install it
globally so the commands are available everywhere:

1. **Keep them in a repo.** A plugin is just a git repo with a `.claude/`
   directory (this repo already qualifies) — optionally add a
   `.claude-plugin/plugin.json` manifest with a `name` and `version`.

2. **Add it as a plugin marketplace / install it.** In Claude Code, use the
   plugin commands to add the repo as a source and install it:

   ```
   /plugin marketplace add <your-username>/twinfolio
   /plugin install twinfolio@<your-marketplace>
   ```

   (Exact subcommands may vary with your Claude Code version — run `/plugin` to
   see what's available.)

3. **Use anywhere.** Once installed, `/setup-twin`, `/add-to-corpus`, `/retheme`,
   and `/deploy` are available in any project. (Project-specific skills like
   `/add-to-corpus` are most useful *inside* a Twinfolio repo, where `content/`
   and the npm scripts exist.)

Alternatively, copy the `.claude/skills/<name>/` folders into your global
`~/.claude/skills/` to make them user-level skills without a plugin.

## Customizing

Edit any `SKILL.md` to fit your workflow — tighten `allowed-tools`, add steps,
or change the tone. Keep the frontmatter `description` accurate, since that's how
Claude Code decides when to reach for the skill. If you add new bash commands, add
the matching entry to `.claude/settings.json` so they run without re-prompting
after trust is accepted.
