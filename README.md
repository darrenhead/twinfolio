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

![Twinfolio demo — a Nikola Tesla twin built from Wikipedia and his 1890s patents, answering with citations in the visitor's language, then publishing to your own repo](docs/assets/demo.gif)

▶ Watch the full 43-second reel at [twinfolio.app](https://twinfolio.app)

<br/>

**[See it live → darrenhead.com](https://darrenhead.com)** &nbsp;·&nbsp; the reference twin runs entirely on Twinfolio.

</div>

---

## What it is

Twinfolio is a portfolio whose chat answers **as you**. Every other "chat with a
personal RAG" project assumes you arrive with a clean corpus to upload — most
people don't have one. Twinfolio flips that: a short voice or text
**self-interview** asks about your work, distills your answers into a grounded
profile, and your twin answers from it — in your voice, with citations, and a
graceful "I haven't written about that" when it doesn't know. You can have
written _nothing_ and still end up with a citeable AI twin in ~10 minutes. You
own the keys, the content, and the deploy: one person per site, plain files in
git, no database.

> **Stuck on anything?** [HELP.md](HELP.md) is a symptom-first troubleshooting
> guide — find what you're seeing, get the exact fix.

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

## 60-second quickstart

```bash
git clone <your-fork-url> twinfolio
cd twinfolio
npm install
npm run dev
```

Open **http://localhost:3000**. A fresh clone greets you with the **setup
wizard** (`/welcome`), which handles everything in one sitting:

1. **Identity** — your name, role, and bio (or skip and interview later).
2. **Branding & look** — site name, tagline, social links.
3. **Models & keys** — paste keys, test them, pick a chat model.
4. **Knowledge** — upload documents, write notes, or run the self-interview;
   the wizard indexes as you go.
5. **Go live** — publish to **your own GitHub repo** and deploy to **Vercel**,
   from inside the wizard, with an env-var checklist and copy buttons.

No keys are required to start — with none, the site runs end-to-end in **demo
mode** (chat streams a friendly canned reply). Add keys whenever you're ready.

> Prefer an agent? In [Claude Code](https://claude.com/claude-code), run
> **`/setup-twin`** — the same onboarding, driven by the bundled skill.

## What each key unlocks

| You set | You get |
| --- | --- |
| _nothing_ | **Demo mode** — the whole site runs: example persona, streamed canned chat, full admin. Explore before signing up for anything. |
| `OPENROUTER_API_KEY` | **Real chat as you** (any model), the **text interview**, and **grounded answers with citations** — the default local-RAG backend embeds your corpus with this same key. One key = a complete twin. |
| `GEMINI_API_KEY` (optional) | The **voice interview** (Gemini Live) and the optional **Gemini File Search** retrieval backend. |

Both keys are yours, from your own accounts, both cheap (see [Cost](#cost)).
Details and degrade behavior: [`docs/keys.md`](docs/keys.md).

## The RAG fork (pick a retrieval backend)

- **Local vectors (default).** A small JSON index (`content/.vectors.json`), no
  database, sub-second, embedded with your OpenRouter key. Handles text, PDFs,
  and images. Zero extra setup to deploy — the build regenerates it.
- **Gemini File Search (optional).** Google's managed retrieval store. Adds
  Office docs (Word / PowerPoint / Excel) and scales to large corpora. Needs a
  Gemini key; the store name is saved into `twinfolio.json` so deploys reuse it.
- **None.** Persona-only, no citations — the keyless demo, or RAG switched off.
- **Pick local unless you need Office docs or a big corpus.** Switch anytime in
  `/admin` → Settings and re-index. Full guide: [`docs/retrieval.md`](docs/retrieval.md).

## Build your twin (the interview)

This is the point of Twinfolio. With an `OPENROUTER_API_KEY` set (text) — and a
`GEMINI_API_KEY` for voice — open the interview from the wizard or `/admin` and
just talk. Your twin asks about your work; you answer out loud or by typing;
share a link and it reads the page. When you're done, it distills everything
into `content/profile.md` and indexes it. Re-interview anytime — newer answers
win on conflict, so the profile stays consistent. You can also drop files into
`content/` directly, or upload them in `/admin` → Knowledge.

## Going live

The wizard's **Go-live** step does this for you: it publishes your site to a new
GitHub repo you own (re-pointing `origin` there and keeping the original
Twinfolio repo as `upstream`, so you can pull future updates), shows the env
vars to copy into Vercel, and opens the Vercel import. Three values matter most:

- `OPENROUTER_API_KEY` — real chat **and** the local-RAG index (the build embeds
  with it; set it before the first build or redeploy after).
- `ADMIN_TOKEN` — a long random value; then log in at `/admin` on the live site
  with it to unlock the Studio.
- After deploy, click **Connect GitHub** in `/admin` → Deploy (one click, no
  tokens) so Studio edits commit back to your repo and redeploy.

A keyless deploy works too — that's demo mode, add keys later. Full env table,
custom domains, and the live-editing model: [`docs/deploy.md`](docs/deploy.md).

## Product tour

<table>
<tr>
<td width="50%" valign="top">
<img src="docs/assets/chat.png" alt="Visitor chat with citations" /><br/>
<sub><b>Grounded chat</b> — visitors ask anything; answers come only from your corpus, with inline source citations.</sub>
</td>
<td width="50%" valign="top">
<img src="docs/assets/admin-corpus.png" alt="Corpus admin and twin map" /><br/>
<sub><b>Knowledge Studio</b> — a twin-map of how your memories connect, a table of every document, URL import, and a re-index button.</sub>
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

## The `/admin` Studio

Visit **`/admin`** (open in local dev; on a live site, log in with your
`ADMIN_TOKEN`). A no-code control panel:

- **Identity** — name, role, bio, positioning, guardrails, greeting.
- **Knowledge** — your **twin map** (a force-directed graph of how your memories
  connect), every document, uploads, URL import, notes, projects, and the
  self-interview.
- **Appearance** — the Theme Studio: a live oklch token editor with dark mode
  and a WCAG-AA contrast check, plus your brand basics; writes `app/theme.css`.
- **Settings** — models (OpenRouter catalog, live pricing, fallbacks), API keys,
  the retrieval backend + re-index, and owner-budget usage caps.
- **Deploy** — a setup checklist, the env block to copy, and **Connect GitHub**.

With git-mode admin on (one click: **Connect GitHub**), saving in the Studio
commits `twinfolio.json` / `app/theme.css` straight to your repo — which
redeploys. That's the whole "no database" trick.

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
                                  └─▶ RagBackend ── Local vectors (default · content/.vectors.json
                                                 │                  · embeds via the OpenRouter key)
                                                 ── Gemini File Search (optional)
                                                 ── None (demo)

   /admin Studio ──▶ ConfigStore ──▶ twinfolio.json + app/theme.css
                     ─ File (local)        "git is the database"
                     ─ GitHub (deployed · commits via octokit)
```

</details>

### Docs

- [`HELP.md`](HELP.md) — symptom-first troubleshooting for owners.
- [`docs/deploy.md`](docs/deploy.md) — Vercel: env vars, domains, git-mode admin, Blob.
- [`docs/keys.md`](docs/keys.md) — every key, what it unlocks, how it degrades.
- [`docs/retrieval.md`](docs/retrieval.md) — the RAG backends in depth.
- [`docs/self-hosting.md`](docs/self-hosting.md) — any Node host, Docker, persistence model.
- [`docs/configuration.md`](docs/configuration.md) — the `twinfolio.json` reference.
- [`docs/skills.md`](docs/skills.md) — the bundled agent skills.
- [`AGENTS.md`](AGENTS.md) / [`CLAUDE.md`](CLAUDE.md) — for coding agents.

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
