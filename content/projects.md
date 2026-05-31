# Projects — Alex Rivers

Deeper write-ups of the projects listed on my portfolio. These match the entries
in `twinfolio.json`; this is demo content for the Twinfolio template — replace it
with your own.

## Twinfolio (2026, live)

**An open-source template that turns your story into an AI portfolio** — a chat
that answers as you, grounded in RAG, with no database required.

- **Problem.** Static portfolios are read-only. Recruiters and collaborators have
  questions a page can't answer, and the most interesting parts of someone's work
  — the tradeoffs, the things that didn't work — never make it onto the page.
- **Approach.** A config-driven Next.js template with a retrieval-grounded chat,
  an `/admin` Studio, and a Theme Studio — deployable in minutes on your own keys.
  The brain is any model via OpenRouter; retrieval is Gemini File Search (managed,
  no vector DB); config and theme are plain files so "git is the database."
- **Outcome.** Anyone can stand up a personal AI twin for the cost of a few cents
  of API usage, with no infrastructure to run.
- **What I learned.** Managed RAG plus a pluggable adapter spine keeps the default
  path zero-ops while leaving room to grow into a hosted SaaS later without a
  rewrite. The hardest design work wasn't the AI — it was making the whole thing
  *degrade gracefully* so it runs and demos with zero API keys.

Stack: Next.js, AI SDK, OpenRouter, Gemini File Search.

## Atlas Analytics (2025, live)

**A real-time product analytics dashboard with sub-second queries over billions
of events.**

- **Problem.** Teams waited minutes for funnel queries, so they stopped asking
  questions — the analytics tool was technically capable but practically unused.
- **Approach.** Columnar storage (ClickHouse), aggressive pre-aggregation, and an
  incremental query planner behind a clean React surface. The planner decides per
  query whether to answer from a rollup or scan raw events.
- **Outcome.** Median query latency dropped from ~45 seconds to under 800ms, and
  weekly active analysts tripled. The behavioral change was the real result: when
  answers are instant, people ask far more — and better — questions.

Stack: TypeScript, ClickHouse, React.

## Field Notes (2024, archived)

**An offline-first mobile app for researchers to capture structured observations
in the wild.**

- **Problem.** Field researchers collect data where there's no connectivity, then
  fight to reconcile it later across devices and teammates.
- **Approach.** A React Native app with a local SQLite store and a sync engine
  built around last-writer-wins-with-history conflict resolution — predictable
  merges with a full audit trail.
- **Outcome.** It ran real expeditions and made messy, multi-device field data
  trustworthy. The app is archived now, but the sync design is the piece of work
  I'm still proudest of from that period.

Stack: React Native, SQLite, custom sync.

## Side projects & writing

I keep a steady trickle of small experiments — CLIs, data viz, and the
occasional post about product-minded engineering. Ask the chat about any of these
and it'll tell you what I actually think, not just what fits in a card.
