# Help — find your symptom, get the fix

This guide is symptom-first: scan the headings for what **you're seeing**, and
each section tells you why it happens and exactly what to do. No prior DevOps
knowledge assumed. ("Vercel → Environment Variables" always means: your project
on [vercel.com](https://vercel.com) → **Settings → Environment Variables**.
After adding or changing a variable there, trigger a **Redeploy** — Deployments
tab → ⋯ menu on the latest deployment → Redeploy — so the site picks it up.)

---

## "Chat says it's in demo mode"

**Why:** there's no `OPENROUTER_API_KEY` where the site is running.

**On your computer (`npm run dev`):** add the key in the wizard's Models step or
`/admin` → Settings → Connections (paste → Test → Save — it's written to
`.env.local` for you), then restart `npm run dev`.

**On your live site:** keys never leave your computer — `.env.local` is not
deployed. Add `OPENROUTER_API_KEY` in Vercel → Environment Variables, then
Redeploy.

## "My twin doesn't cite my documents"

**Why:** retrieval isn't running — the index hasn't been built, or its key is
missing for your backend (`/admin` → Settings shows which backend you're on).

**Local vectors (the default):** it embeds with your **OpenRouter** key (no
Gemini needed). Locally: make sure the key is connected, then hit **Re-index**
in `/admin` → Settings (or run `npm run embed`).

**File Search:** it needs your **Gemini** key and a provisioned store. Connect
the key in `/admin` → Settings, then **Re-index** — the store name is saved into
`twinfolio.json` automatically.

**On Vercel (local backend):** the index is rebuilt during each deploy **only
if `OPENROUTER_API_KEY` is set at build time**. If you added the key after the
first deploy, Redeploy once. For File Search: set `GEMINI_API_KEY` in Vercel.

## "/admin is locked on my live site"

**Why:** the deployed Studio locks itself unless `ADMIN_TOKEN` is set — that's
deliberate (fail closed, not open).

**Fix:** add `ADMIN_TOKEN` in Vercel → Environment Variables (any long random
value — the wizard's Go-live step let you pick one; reuse that), Redeploy, then
open `/admin` on your live site and enter the token as the password.

## "My live site shows the welcome / lock screen to visitors"

**Why:** the site still carries the example persona, so it's "unconfigured."
Visitors get the demo homepage (only signed-in owners are steered to the
wizard) — if visitors see a lock screen, they followed a direct `/welcome` link,
or your deploy predates the current behavior.

**Fix:** finish making it yours — complete the wizard locally and push (or sign
in at `/admin` and save your identity). Once your real name is saved, the
welcome nudge stops entirely. If the deploy is old, push or Redeploy to update.

## "I edited in /admin but my live site didn't change"

**Why:** a deployed site can't write its own files. Saves only persist once
git-mode admin is on — and even then, each save commits to GitHub and takes
~1 minute to redeploy.

**Fix:** open `/admin` → Deploy and click **Connect GitHub** (one click, no
tokens — enter the shown code at github.com/login/device). Then re-save your
edit and wait for the redeploy to finish (watch the Vercel Deployments tab).

## "My admin edit disappeared after a deploy"

**Why:** two saves raced inside the same redeploy window. Each save commits the
whole config from the running build's snapshot — if you saved section B while
section A's commit was still deploying, B's commit was built from a config that
didn't have A yet, and overwrote it.

**Fix:** re-apply the lost edit. Going forward: save, let the redeploy finish
(~1 min), then save the next section.

## "I deleted a document but the twin still knows it"

**Why:** the file is committed in your repo, so it ships inside every deploy —
the live admin can only delete the runtime copy, and the committed one returns
on the next load and re-index.

**Fix:** delete it from `content/` in the repo itself — locally:
`git rm content/<file> && git commit -m "remove doc" && git push` (or delete it
in GitHub's web UI). The push triggers a rebuild that re-indexes without it.

## "I got a duplicate File Search store"

**Why:** older versions only kept the store name in `.env.local`, so a second
machine (or a lost `.env.local`) provisioned a fresh store. The name is now
saved into `twinfolio.json` and reused everywhere.

**Fix:** keep the store named in `twinfolio.json` (`rag.storeName`) and delete
the extras in [Google AI Studio](https://aistudio.google.com). If one store
accumulated duplicate documents from old re-indexes, just Re-index once — it
now replaces documents by name.

## "Office docs won't index on Local"

**Why:** the local backend handles text, PDFs, and images — but not Word /
PowerPoint / Excel. Those need the File Search backend.

**Fix:** either save the doc's content as text/markdown (paste it into a note in
`/admin` → Knowledge), or switch the backend: `/admin` → Settings → backend →
**File Search**, connect a Gemini key, Save, then **Re-index**.

## "Where do my keys live? Are they safe?"

Locally: in `.env.local`, which is gitignored — it never enters your repo or
your published GitHub project. On a live site: in your host's environment
variables (Vercel → Environment Variables). Keys are read only on the server
and are never sent to the browser or echoed back by the admin. One caveat to
know: if you enable Vercel **Blob**, corpus files live at public, unguessable
URLs — fine for portfolio content, but don't upload secrets as documents.

## "How do I start onboarding over?"

Open **http://localhost:3000/welcome** directly (in local dev it's always
available; on a live site, sign in at `/admin` first). The wizard loads your
current values, so you can redo any step — identity, keys, knowledge, go-live —
without losing the rest. Re-running the interview is always safe: newer answers
win.

## "How do I pull future Twinfolio updates?"

If you published through the wizard's Go-live step, your clone's `origin` is
your repo and the original project is kept as the `upstream` remote. Then:

```bash
git fetch upstream
git merge upstream/main   # resolve any conflicts (usually none in your content)
git push
```

If `git remote -v` shows no `upstream`, add it once:
`git remote add upstream <the Twinfolio repo URL you originally cloned>`.

## Still stuck?

- Re-run the guided paths: **`/setup-twin`** (onboarding) and **`/deploy`**
  (going live) in Claude Code — or open their `SKILL.md` files in
  `.claude/skills/` and follow the steps with any agent.
- Read the deeper guides: [`docs/deploy.md`](docs/deploy.md),
  [`docs/keys.md`](docs/keys.md), [`docs/retrieval.md`](docs/retrieval.md).
- Or open an issue on the Twinfolio GitHub repository (the repo you cloned —
  its Issues tab) with what you saw and what you expected. The project is
  provided as-is, but clear reports help everyone who hits the same wall after
  you.
