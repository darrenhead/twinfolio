---
name: Bug report
about: Something in Twinfolio doesn't work the way the docs say it should
title: "[bug] "
labels: bug
---

> Heads up: Twinfolio is provided **as-is, no support, no guarantees**. Filing a
> bug is welcome, but a fix or a reply isn't promised. A fork + PR is often the
> fastest path.

## What happened

A clear, concise description of the bug.

## Expected

What you expected to happen instead.

## Steps to reproduce

1.
2.
3.

## Environment

- **Mode:** demo (no keys) / real chat (OpenRouter) / + RAG (Gemini)
- **RAG backend** (`rag.backend` in `twinfolio.json`): `local` / `filesearch` / `none`
- **Where:** local `npm run dev` / deployed (Vercel) / other:
- **`ConfigStore`:** local files / git-mode (`CONFIG_STORE=github`)
- **Node version** (`node -v`):
- **Twinfolio commit / version:**

## Degrade check

- [ ] I confirmed this still reproduces with the relevant key(s) set correctly.
- [ ] If it's a "missing key" crash, I've noted exactly which key is unset —
      the app is supposed to degrade (demo chat / empty retrieval), never crash.

## Logs / screenshots

Paste any relevant errors, console output, or screenshots. **Redact secrets** —
never paste API keys or `.env.local` contents.
