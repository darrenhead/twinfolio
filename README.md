<div align="center">

<img src="docs/assets/logo.png" alt="Twinfolio" width="88" />

# Twinfolio

### Don't have a blog? Talk to it.

A free, open-source engine for a personal site that **talks**. Visitors chat with an
AI version of you that answers **only from your real work** — and you build that
knowledge by _talking to it_, not by uploading a corpus you already wrote.

<p>
  <a href="https://darrenhead.com"><img alt="live demo" src="https://img.shields.io/badge/live_demo-darrenhead.com-111?style=flat" /></a>
  <a href="LICENSE"><img alt="license" src="https://img.shields.io/badge/license-AGPL--3.0-blue?style=flat" /></a>
  <a href="#60-second-quickstart"><img alt="quickstart" src="https://img.shields.io/badge/quickstart-3%20commands-green?style=flat" /></a>
  <img alt="built with" src="https://img.shields.io/badge/Next.js_16-black?style=flat&logo=next.js" />
</p>

Single-tenant · config-driven · **no database** · **runs with zero API keys** (demo mode)

<br/>

<img src="docs/assets/hero.png" alt="Twinfolio — chat with an AI version of you, grounded in your real work" width="100%" />

<br/>

**[See it live → darrenhead.com](https://darrenhead.com)** &nbsp;·&nbsp; the reference twin runs entirely on Twinfolio.

</div>

---

## The wedge

Every other "chat with a personal RAG" project assumes you arrive with a clean corpus
to upload. Most people don't have one.

**Twinfolio flips that.** You build your corpus by **talking** — a short voice or text
self-interview where your twin asks about your work, then distills the conversation into
a canonical profile it can answer from. Paste a link mid-interview and it reads the page
for you. You can have written _nothing_ and still end up with a grounded, citeable AI
twin in ~10 minutes.

The self-interview is the hero, not a footnote.

<table>
<tr>
<td width="50%" valign="top">
<img src="docs/assets/interview.png" alt="Voice self-interview" /><br/>
<sub><b>Talk to build it</b> — the twin interviews <i>you</i> about your work, by voice or text, and shows the cost live as you speak.</sub>
</td>
<td width="50%" valign="top">
<img src="docs/assets/interview-save.png" alt="Interview saved to corpus" /><br/>
<sub><b>It writes your corpus</b> — the session is normalized, proper-noun-corrected, and distilled into <code>profile.md</code>. Re-interview anytime; newer answers win.</sub>
</td>
</tr>
</table>

## Why

Static portfolios are read-only. Clients, collaborators, and the curious have questions
a page can't answer — and your best visitors arrive after hours. Twinfolio turns your
story into a **conversational twin**: it answers in your voice, stays grounded in what
_you_ actually said and wrote, cites its sources, and **declines gracefully** when it
doesn't know ("I haven't written about that") instead of making something up. You own the
keys, the content, and the deploy.

## Product tour

<table>
<tr>
<td width="50%" valign="top">
<img src="docs/assets/chat.png" alt="Visitor chat with citations" /><br/>
<sub><b>Grounded chat</b> — visitors ask anything; answers come only from your corpus, with inline source citations.</sub>
</td>
<td width="50%" valign="top">
<img src="docs/assets/admin-corpus.png" alt="Corpus admin and twin map" /><br/>
<sub><b>Corpus Studio</b> — a twin-map of how your memories connect, a table of every document, URL import, and a re-index button.</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/assets/admin-theme.png" alt="Theme editor" /><br/>
<sub><b>Theme editor</b> — a live oklch token editor with dark mode and a WCAG-AA contrast check. No code.</sub>
</td>
<td width="50%" valign="top">
<img src="docs/assets/admin-settings.png" alt="Keys and retrieval backend" /><br/>
<sub><b>Settings</b> — connect/test/disconnect keys, pick a retrieval backend, re-index. "Git is the database."</sub>
</td>
</tr>
</table>

## What it is

- **Self-interview → corpus.** Talk (voice via Gemini Live, or text); the transcript is
  normalized and distilled into a canonical `profile.md` your twin draws on. The primary
  onboarding path — no writing required.
- **Bounded RAG chat.** Answers come only from your corpus, with inline citations. Low
  retrieval confidence → it declines rather than inventing. That's a feature.
- **Single-tenant, no database.** One deployment = one person. Your corpus lives in flat
  files / git. Retrieval defaults to **local vectors** (a small JSON index, no DB,
  sub-second); **Gemini File Search** and a DB backend are swappable options.
- **Free demo mode, no keys.** Boots and runs end-to-end with zero API keys so a visitor
  gets the "aha" before anyone touches a dashboard.
- **Two onboarding ramps.** Developers: config files, CLI, bundled agent skills
  (first-class in Claude Code, runnable by any coding agent), self-host.
  Non-technical owners: a no-code `/admin` Studio + guided wizard.
- **"Git is the database."** `twinfolio.json` and `app/theme.css` are plain files; the
  deployed admin can commit edits back to GitHub, which redeploys. No DB to run.
- **Self-distribution.** An optional, tasteful "powered by Twinfolio" badge. fork →
  deploy → backlink → new forks is the whole growth model.

## What it is NOT

Twinfolio is deliberately narrow. These are out of scope — PRs that add them won't be
merged:

- **Not a CRM / lead-capture tool.** No contact harvesting, lead scoring, CRM sync, or
  visitor analytics. The "answers in your voice, 24/7" story is _marketing_, not a data
  pipeline — it contradicts the no-database soul.
- **Not a tool for interviewing other people.** It interviews **you**, to build **your**
  twin. Interviewing / testing / scoring participants, users, or candidates is a
  different product.
- **Not a clone or companion.** It's "an AI version of me, trained on my work," always
  legibly an AI. No para-social / grief / deepfake framing.
- **Not an ATS or recruiter-screening tool.**
- **Not a hosted SaaS.** No paid tier, no billing, no managed hosting here. It's a free
  thing you deploy yourself.

## 60-second quickstart

```bash
git clone <your-fork-url> twinfolio
cd twinfolio
npm install
npm run dev
```

Open **http://localhost:3000**. The site is live in **demo mode** with **no keys** — the
chat streams a friendly canned reply, the example persona renders, and the whole flow
works so you can explore before configuring.

> Prefer to be walked through it? In [Claude Code](https://claude.com/claude-code), run
> **`/setup-twin`** — it asks for your name/role and keys, writes `.env.local`, updates
> `twinfolio.json`, optionally indexes your corpus, and boots the server.

## Build your twin (the interview)

This is the point of Twinfolio. With an `OPENROUTER_API_KEY` set (text) — and a
`GEMINI_API_KEY` for voice — open the onboarding interview from the admin and just talk.
Your twin asks about your work; you answer out loud or by typing; share a link and it
reads the page. When you're done, it distills everything into `content/profile.md` and
indexes it. Re-interview anytime to add more — newer answers win on conflict, so the
profile stays consistent.

## Go live (add keys)

```bash
cp .env.example .env.local
```

1. **Real chat** — get an [OpenRouter key](https://openrouter.ai/keys) and set
   `OPENROUTER_API_KEY`. The chat (and the text interview) now answer in your voice with
   any model you pick. Without it: demo mode.

2. **Grounded answers (RAG)** — get a [Gemini key](https://aistudio.google.com/apikey)
   and set `GEMINI_API_KEY`. Then build the retrieval index for your chosen backend:
   - **Local vectors (default)** — fast, no database, ships with your deploy:

     ```bash
     npm run embed          # builds content/.vectors.json
     ```

   - **Gemini File Search (optional)** — managed, handles PDFs + large corpora. Set
     `rag.backend` to `filesearch` in `twinfolio.json`, then:

     ```bash
     npm run provision-store   # creates a store, prints GEMINI_FILE_SEARCH_STORE_NAME
     npm run ingest <path>     # add a single file/dir later
     ```

Put your real story in **`content/`** (markdown / txt / pdf), or — better — just run the
interview and let it write `profile.md` for you. Re-index after any change (the admin can
do it for you, or `npm run embed`).

## The `/admin` Studio

Visit **`/admin`** (open in local dev; gated by `ADMIN_TOKEN` + a `tw_admin` cookie in
production). A no-code control panel:

- **Identity** — name, role, bio, positioning, guardrails, greeting.
- **Branding** — site name, tagline, logo, social links, powered-by badge.
- **Theme** — live oklch token editor with dark mode + a WCAG-AA contrast check; writes
  `app/theme.css`.
- **Corpus** — your **twin map** (a force-directed graph of how your memories connect), a
  data table of every document, URL import, and a full-page editor.
- **Models** — pick a default + cheap/balanced/best presets from OpenRouter, live pricing.
- **Usage** — owner-budget caps (daily tokens, turns, per-visitor limits).
- **Settings** — API keys (OpenRouter + Gemini) and the retrieval backend + re-index.
- **Deploy** — a setup checklist and completeness meter.

With git-mode admin (`CONFIG_STORE=github` + a GitHub PAT), saving in the Studio commits
`twinfolio.json` / `app/theme.css` straight to your repo — which redeploys. That's the
whole "no database" trick.

## Bundled agent skills

First-class slash commands in [Claude Code](https://claude.com/claude-code) — and
runnable by any coding agent (see [`AGENTS.md`](AGENTS.md)):

| Skill                | What it does                                                                  |
| -------------------- | ----------------------------------------------------------------------------- |
| **`/setup-twin`**    | Flagship onboarding — makes the repo yours and boots it (works with no keys). |
| **`/add-to-corpus`** | Drop a file, URL, or text into `content/` and re-index it.                    |
| **`/retheme`**       | Redesign the look by editing `app/theme.css` oklch tokens (keeps WCAG AA).    |
| **`/deploy`**        | Walk the Vercel deploy — env vars, domain, git-mode admin.                    |

See [`docs/skills.md`](docs/skills.md) for details — running them in other agents,
and installing them as a Claude Code plugin across projects.
_(Skills are prompts — opening the repo runs nothing until you act on them and accept
workspace trust.)_

## Deploy to Vercel

A standard Next.js app with no database, so deploying is env vars + a push:

1. Push your repo to GitHub.
2. Import it at [vercel.com/new](https://vercel.com/new) — Next.js auto-detected.
3. Add env vars (`OPENROUTER_API_KEY`, `GEMINI_API_KEY`, optionally
   `GEMINI_FILE_SEARCH_STORE_NAME`, `ADMIN_TOKEN`, `USAGE_SALT`). It deploys without them
   too — that's demo mode.
4. (Optional) Custom domain + git-mode admin (`CONFIG_STORE=github`) +
   `BLOB_READ_WRITE_TOKEN` to re-index live without a redeploy.

Full guide — env table, backend choice, git-mode admin — in [`docs/deploy.md`](docs/deploy.md).

## Architecture

<div align="center">
<img src="docs/assets/architecture.png" alt="Twinfolio architecture — interview pipeline feeds the corpus; chat reads it through a swappable RAG backend; the admin Studio persists config via a swappable ConfigStore" width="100%" />
</div>

One Studio UI, swappable adapters behind two seams: `ConfigStore` (where config persists)
and `RagBackend` (how retrieval happens). The interview pipeline (capture → normalize →
proper-noun pass → distill → write → re-index) is the core.

<details>
<summary>Text version of the diagram</summary>

```
   Owner ── interview (voice/text) ──▶ capture → normalize → distill ──▶ content/profile.md
                                                                              │ (re-index)
                                                                              ▼
   Visitor ── chat ──▶ app/api/chat (AI SDK v6) ──▶ OpenRouter (any model, the brain)
                                  │
                                  └─▶ RagBackend ── Local vectors (default · content/.vectors.json)
                                                 ── Gemini File Search (optional)
                                                 ── None (demo)

   /admin Studio ──▶ ConfigStore ──▶ twinfolio.json + app/theme.css
                     ─ File (local)        "git is the database"
                     ─ GitHub (deployed · commits via octokit)
```

</details>

## Cost

Runs on **your** keys, and they're cheap:

- **Indexing your corpus** — roughly **~$0.02** one-time for a typical portfolio.
- **Per chat turn** — roughly **~$0.002** with an efficient default model.
- **Voice interview** — a few cents for a full session (shown live as you talk).

Built-in usage caps (**/admin → Usage**) protect your budget from runaway traffic.

## Tech

Next.js 16 (App Router) · React 19 · AI SDK v6 (`ai` + `@ai-sdk/react`) ·
`@openrouter/ai-sdk-provider` · `@google/genai` (Live voice + File Search) · Tailwind v4 ·
shadcn-style UI on `radix-ui` primitives · `culori` (theme engine) · `@octokit/rest`
(git-mode admin) · TypeScript strict.

## Contributing & support

> **Provided as-is. No support, no guarantees. Fork freely. PRs welcome but not promised a
> review.** This is deliberate — the project is a free gift, not a service, and must not
> become an unpaid obligation.

When in doubt, the project cuts toward one thing: making the twin _effortlessly,
unmistakably you_. Requests that pull it toward a CRM, a clone, a hosted SaaS, or a tool
for interviewing other people are out of scope (see **What it is NOT**).

## License

[AGPL-3.0](LICENSE). Free to use and self-host. If you run a **modified** version as a
network service, you must offer your source under the same license. Fork freely.
