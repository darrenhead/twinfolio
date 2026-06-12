# Twinfolio docs

Deploy-your-own AI portfolio: a personal site whose chat answers **as you**,
grounded only in a corpus you build by talking to it. Single-tenant,
config-driven, **no database** by default, **runs with zero keys** (demo mode).

New here? Run **`/setup-twin`** in [Claude Code](https://claude.com/claude-code),
or follow the [60-second quickstart](../README.md#60-second-quickstart). Then
come back for the details below.

Something not working? **[HELP.md](../HELP.md)** is the symptom-first
troubleshooting guide — find what you're seeing, get the exact fix.

## Guides

- **[deploy.md](deploy.md)** — ship to Vercel: import, env vars, custom domain, git-mode admin.
- **[keys.md](keys.md)** — every API key, what it lights up, and how each one degrades when absent.
- **[retrieval.md](retrieval.md)** — the RAG backends: local vectors (default), Gemini File Search, and none.
- **[self-hosting.md](self-hosting.md)** — run it anywhere: build, runtime persistence (git + Vercel Blob), no-database operation.
- **[configuration.md](configuration.md)** — `twinfolio.json` reference: persona, branding, models, usage, projects.
- **[skills.md](skills.md)** — the bundled Claude Code skills (`/setup-twin`, `/add-to-corpus`, `/retheme`, `/deploy`) and how to install them as a plugin.

## Going further

- **[`/add-vector-db` skill](../.claude/skills/add-vector-db/SKILL.md)** — optional: wire retrieval to a vector database you own (pgvector, Pinecone, Qdrant…) in your fork. Most people want local vectors or File Search instead.
- **[examples/](../examples/)** — a gallery of starter personas (PM, fractional CTO, indie founder, author, designer) to start from instead of the default.
