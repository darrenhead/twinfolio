---
name: Feature request
about: Propose an addition that fits Twinfolio's deliberately narrow scope
title: "[feature] "
labels: enhancement
---

> Heads up: Twinfolio is intentionally small and **provided as-is**. Most ideas
> are best built in **your own fork** — PRs are welcome but **not promised a
> review**, and out-of-scope features won't be merged. Please confirm scope
> below before writing any code.

## The idea

What you'd like to add, and the problem it solves.

## Scope confirmation (please check honestly)

- [ ] This keeps Twinfolio **single-tenant** — one deployment = one person.
- [ ] This keeps the **no-database-by-default** soul (no DB required to run).
- [ ] This degrades with **zero keys** (no new required env var, no crash).
- [ ] This is **not** any of the out-of-scope items below.

**Out of scope** (these won't be merged — see
[CONTRIBUTING.md](../../CONTRIBUTING.md) and the README's "What it is NOT"):

- CRM / lead-capture / visitor analytics
- Multi-tenant or fleet management (managing many twins / accounts / orgs)
- Interviewing **other people** (participants, users, candidates; ATS / screening)
- Hosted SaaS, paid tiers, or billing
- Clone / companion framing (it's always legibly an AI version of you)

## Is this really a core change?

- [ ] This belongs in **core** because it serves "make the twin unmistakably you"
      for everyone.
- [ ] This is better as a **fork-only** change (e.g. a vector database — use the
      bundled **`/add-vector-db`** skill — or another personal customization).

## Anything else

Mockups, links, or prior art.
