# Bundled Claude Code skills

Twinfolio ships four [Claude Code](https://claude.com/claude-code) skills in
`.claude/skills/`. They turn the heavier workflows — onboarding, adding
knowledge, retheming, deploying — into single slash commands an agent runs for
you.

> **Skills are prompts.** Each `SKILL.md` is Markdown instructions that Claude
> follows — opening this repo executes nothing. They only run when you invoke
> them and after you accept the workspace trust prompt. The allowlist in
> `.claude/settings.json` keeps their bash to a conservative set
> (`npm run dev/build/lint/typecheck/provision-store/ingest`, `node --version`,
> `git status`).

## The skills

### `/setup-twin`

The flagship onboarding (Door A). It reads `twinfolio.json` and `.env.example`,
asks for your persona name/role and optional keys (OpenRouter, Gemini), writes
`.env.local`, updates `twinfolio.json` with your identity, optionally runs
`npm run provision-store` to index the example corpus, and boots `npm run dev`.
**Works with no keys** — drops you into demo mode end-to-end.

> Run this first in a fresh clone.

### `/add-to-corpus`

Hand it a file path, a URL, or a block of text. It lands the material as a clean
file in `content/`, runs `npm run ingest <path>` to re-index it (idempotent by
content hash), and confirms what the twin now knows. If RAG isn't configured yet,
it saves the file for later.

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
description: When to use this skill (Claude reads this to decide to invoke it).
allowed-tools: Read Edit Write Bash(npm run *) Bash(git status)
---

# Step-by-step instructions Claude follows…
```

- **`name`** — the slash command (`/setup-twin`).
- **`description`** — *when* to use it; this is what Claude matches against.
- **`allowed-tools`** — optional tool scoping for the skill.
- **Body** — concrete steps referencing real files and the npm scripts.

Claude auto-suggests a skill when your request matches its `description`, or you
can invoke it explicitly by name.

## Install them as a plugin (across projects)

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
Claude decides when to reach for the skill. If you add new bash commands, add the
matching entry to `.claude/settings.json` so they run without re-prompting after
trust is accepted.
