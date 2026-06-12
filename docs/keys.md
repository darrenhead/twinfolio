# API keys

Twinfolio runs with **zero keys**. The first thing it does on a fresh clone is
boot in **demo mode** — the chat streams a friendly canned reply, the example
persona renders, and the whole flow works end-to-end. You can explore the entire
product before signing up for anything.

You add keys to turn the demo into *you*. There are only two, both from your own
accounts, both cheap, both optional:

| Key | Get it from | What it lights up |
| --- | --- | --- |
| `OPENROUTER_API_KEY` | [openrouter.ai/keys](https://openrouter.ai/keys) | The chat brain · the **text** self-interview · **local RAG** (the default backend embeds your corpus with this same key) |
| `GEMINI_API_KEY` | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) | The optional **Gemini File Search** backend · the **voice** self-interview |

You can add the first, both, or neither. Everything degrades — a missing key
never crashes the app, it just falls back a step (see
[Degrade mode](#what-happens-with-no-keys)).

There are **two ways** to add a key:

- **In the app** — `/admin` → **Settings → Connections**: paste, **Test**, **Save**.
  In local dev this writes the key into `.env.local` for you. (See
  [Rotating & revoking](#rotating-and-revoking-a-key) for how the Studio handles
  this in production.)
- **By hand** — `cp .env.example .env.local` and paste the value next to the
  variable name.

Both end up in the same place: `.env.local`, a gitignored file that never leaves
your machine.

---

## OpenRouter — the chat brain (and your twin's memory)

OpenRouter is one account that gives you every model (Gemini, Claude, GPT, Llama,
and more) behind a single key. Twinfolio's chat and **text** interview run through
it — and so do the **embeddings** for the default local-vectors RAG backend, so
this one key gives you a fully grounded twin.

1. **Sign up** at [openrouter.ai](https://openrouter.ai).
2. **Create a key** at [openrouter.ai/keys](https://openrouter.ai/keys). It looks
   like `sk-or-v1-…`.
3. **Add it** as `OPENROUTER_API_KEY` — in the Studio (paste → **Test** → **Save**)
   or directly in `.env.local`:

   ```bash
   OPENROUTER_API_KEY=sk-or-v1-…
   ```

4. **Set a spend limit.** OpenRouter lets you pre-fund credits and cap spend per
   key — do it. A runaway key can't cost more than the limit you set. Twinfolio
   also has its own [usage caps](#one-more-safety-net-usage-caps) on top.

5. **Build your retrieval index.** The default backend is **local vectors** — a
   small JSON index, no database, embedded with this same key:

   ```bash
   npm run embed          # builds content/.vectors.json
   ```

   Re-run it (or hit **Re-index** in the Studio) whenever your corpus changes.
   On Vercel, every build re-runs it automatically as long as the key is set.

**What it costs.** Roughly **~$0.002 per chat turn** with the efficient default
model, and a few cents for a full text interview. Indexing a typical corpus is a
one-time **~$0.02**. You're paying OpenRouter directly, on your own card, at the
model's list price — Twinfolio takes no cut and adds no markup.

**Without it:** the chat stays in demo mode (a canned reply, still streamed so the
UI works), and the local index isn't built. Nothing breaks.

> **Pick your model in the Studio.** `/admin → Models` lets you choose the default
> and cheap/balanced/best presets from OpenRouter's live catalog. A cheaper model
> means cheaper turns.

---

## Gemini — File Search and the voice interview

A Gemini key (from Google AI Studio) is **optional**. It powers two things: the
managed **Gemini File Search** retrieval backend (an alternative to the default
local vectors — useful for Office docs and large corpora) and the realtime
**voice** interview. It is *not* needed for grounded answers on the default
backend — that runs on your OpenRouter key.

1. **Sign up** at [aistudio.google.com](https://aistudio.google.com).
2. **Create a key** at [aistudio.google.com/apikey](https://aistudio.google.com/apikey).
   It looks like `AIza…`.
3. **Add it** as `GEMINI_API_KEY` — in the Studio (paste → **Test** → **Save**) or
   in `.env.local`:

   ```bash
   GEMINI_API_KEY=AIza…
   ```

4. **(Optional) Switch to File Search.** Set `rag.backend` to `filesearch` in
   `twinfolio.json` (or in `/admin` → Settings) and run `npm run provision-store`
   — it creates a Gemini File Search store and saves the store name into
   `twinfolio.json` (`rag.storeName`), so other machines and deploys reuse the
   same store. Details in [`docs/deploy.md`](deploy.md).

**Without it:** the twin still chats *and* still grounds answers with citations
on the default local backend (OpenRouter key only). You just lose the File
Search backend option, and the voice interview is hidden — the text interview
still works. Nothing throws.

> **Want to own your vectors in a database instead?** That's an optional,
> advanced path — there's no shipped DB backend. The `/add-vector-db` skill
> scaffolds one for your chosen provider (pgvector, Pinecone, Qdrant, …) in your
> fork. For almost everyone, local vectors or File Search is the right call.

---

## Where your keys live, and why the browser never sees them

This is the part to be relaxed about. Keys are treated as secrets, by design:

- **Server-side only.** Your keys are read solely in route handlers, server
  actions, and CLI scripts — code that runs on the server (or your laptop), never
  in the visitor's browser. A visitor inspecting the page, the network tab, or the
  JavaScript bundle will not find your key. The only env vars that ever reach the
  client are the two intentionally public ones, `NEXT_PUBLIC_SITE_NAME` and
  `NEXT_PUBLIC_SITE_URL` — names, not secrets. **Never** prefix a real key with
  `NEXT_PUBLIC_`.
- **Stored in `.env.local`, never in git.** In local development your keys live in
  `.env.local`, which is gitignored out of the box. It is not committed, not
  pushed, and not part of the repo you share. When you save a key in the Studio,
  it writes to that same local file.
- **In production, keys live in the host's env.** On a deployed site you set keys
  in your host's dashboard (e.g. Vercel → Settings → Environment Variables), not
  in any file in the repo. The deployed Studio **won't** write keys to disk in
  production — it tells you to set them in the host instead. Your repo stays clean.
- **Never echoed back.** The Studio's key field always starts empty, even when a
  key is already connected. The server never sends a saved key back to the
  browser — it can only show you whether one is **Connected**.

Put plainly: a key you add is used to make API calls *from the server* and is
never shipped to anyone visiting your site.

---

## Rotating and revoking a key

You're never locked in. To replace a key, do it in two places:

1. **At the provider** — regenerate (or delete) the key in your OpenRouter or
   Google AI Studio dashboard. This is what actually invalidates the old secret.
2. **In Twinfolio** — `/admin → Settings → Connections`, hit **Disconnect** to
   remove the stored key, then paste the new one and **Save**. (Editing
   `.env.local` by hand and restarting the dev server does the same thing.)

Rotate on any schedule you like, and rotate immediately if a key was ever pasted
somewhere it shouldn't have been. Because the provider holds the real switch,
revoking there stops the old key cold even if a copy lingers.

---

## One more safety net: usage caps

Even with valid keys, `/admin → Usage` enforces owner-budget caps — daily token
and turn limits for the whole site, plus a per-visitor cap. When the budget for
the day is spent, visitors get a polite "check back tomorrow" message instead of
spending more of your money. Combined with a spend limit set at OpenRouter, your
exposure is bounded on both ends.

---

## TL;DR

- The app **runs with no keys** (demo mode). Nothing is required.
- **OpenRouter** → real chat + text interview + grounded answers on the default
  local backend (it embeds your corpus too). ~$0.002/turn. Set a spend limit.
- **Gemini** (optional) → the File Search backend + the voice interview.
- Keys are **server-only**, kept in `.env.local` (dev) or your host's env (prod),
  and **never committed or sent to the browser**.
- Rotate anytime: regenerate at the provider, **Disconnect** in `/admin`.
