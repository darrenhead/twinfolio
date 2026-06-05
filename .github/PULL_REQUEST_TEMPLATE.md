<!--
Thanks for the PR. Reminder: Twinfolio is provided as-is — review is welcome but
not promised, and out-of-scope changes won't be merged. The checklist below is
the bar a change has to clear.
-->

## What this changes

A short description of the change and why.

Closes #<!-- issue number, if any -->

## Checklist

- [ ] **Stays single-tenant** — one deployment = one person; no accounts, orgs,
      or fleet management.
- [ ] **No database required** — keeps the no-database-by-default soul; any
      vector DB stays a fork-only path via the **`/add-vector-db`** skill, not core.
- [ ] **Within scope** — not CRM / lead-capture / visitor-analytics, not
      multi-tenant, not interviewing other people, not hosted-SaaS / paid tiers,
      not clone/companion framing (see
      [CONTRIBUTING.md](../CONTRIBUTING.md) → Scope).
- [ ] **Degrades with zero keys** — no new required env var; a missing key falls
      back (demo chat / empty retrieval), never crashes.
- [ ] **No new core dependencies.**
- [ ] **`npm run typecheck` passes.**
- [ ] **`npm run lint` passes.**
- [ ] **`npm run test` passes.**

## Notes for reviewers

Anything else worth knowing — trade-offs, screenshots, follow-ups.
