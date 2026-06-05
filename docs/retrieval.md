# Retrieval (RAG)

Twinfolio's chat answers **only from your corpus** — your real work, in your
voice — with inline citations. When retrieval comes back empty or low-confidence,
the twin declines ("I haven't written about that") instead of inventing. That
grounding is the whole point.

Retrieval lives behind one tiny seam, the `RagBackend` interface
(`lib/rag/types.ts`), and Twinfolio ships **three** implementations. The default
is **local vectors** — a small JSON index, no database, sub-second. You don't have
to choose anything to start; the default just works.

```
chat turn ─▶ RagBackend.retrieve(query) ─▶ grounding chunks ─▶ answer + citations
                  │
                  ├─ local        content/.vectors.json   (DEFAULT · no DB)
                  ├─ filesearch   Gemini File Search       (managed · PDFs)
                  └─ none         []                        (demo · persona-only)
```

You pick the backend with `rag.backend` in `twinfolio.json` (or the `/admin`
Settings dropdown, or the `RAG_BACKEND` env var). Everything degrades: with no
Gemini key, or an empty index, retrieval returns `[]` and the twin answers from
persona only — it never crashes.

---

## The shipped backends

| | **Local vectors** (default) | **Gemini File Search** | **None** |
| --- | --- | --- | --- |
| `rag.backend` | `local` | `filesearch` | `none` |
| What it is | A committable JSON index (`content/.vectors.json`) searched in-memory with cosine top-K | Google's managed retrieval store — no index to host | No retrieval; persona-only |
| Database | None | None (managed by Google) | None |
| Build / index with | `npm run embed` | `npm run provision-store` (+ `npm run ingest <path>`) | nothing |
| Needs a key | Gemini key (to embed) | Gemini key + `GEMINI_FILE_SEARCH_STORE_NAME` | none |
| File types | text — `.md` / `.mdx` / `.txt` | text **and PDF** | n/a |
| Speed | sub-1s (no LLM in the retrieval path) | a `generateContent` call per turn (capped at 12s) | instant |
| Citations | yes (with similarity scores) | yes (grounding chunks) | no |
| Best for | almost everyone — a portfolio-sized corpus | large corpora, or when you need PDFs ingested as-is | the keyless demo, or turning RAG off |

### Local vectors — the default

`npm run embed` reads `content/*.{md,mdx,txt}`, chunks and embeds them with
`gemini-embedding-001`, and writes a single `content/.vectors.json`. At chat time
the query is embedded once (~150–400ms) and scored against the index in memory —
no LLM, no vector DB, no network round-trip to a retrieval model. Fast and cheap.

It needs a Gemini key only to **build** the index (and to embed the query at
chat time). No key → `npm run embed` skips the build with a warning and exits
cleanly; the twin falls back to whatever's committed, or to persona-only.

> Local vectors index **text only**. PDFs in `content/` are listed in the admin
> but skipped by the local embedder — they're not UTF-8. If your corpus leans on
> PDFs, use File Search.

### Gemini File Search — optional, managed

Set `rag.backend` to `filesearch`, then provision a store:

```bash
npm run provision-store      # creates a store, ingests content/, prints the store name
```

Paste the printed `GEMINI_FILE_SEARCH_STORE_NAME` into `.env.local` (or your
host's env). Add files later, idempotently (skips unchanged by hash):

```bash
npm run ingest -- <path/to/file-or-dir>
```

File Search is managed by Google — there's no index file to commit or persist.
It handles PDFs and scales past what a single JSON file comfortably holds. The
trade is that each chat turn makes a `generateContent` retrieval call (capped at
12s, then it degrades to persona-only rather than hanging the turn).

### None — demo / off

`none` retrieves nothing. The twin answers from its persona alone, with no
citations. This is the safe keyless fallback (and what an unrecognized backend
value falls back to), so the **demo boots with zero keys**. Set it explicitly
when you want a persona-only twin with retrieval switched off.

---

## Add to your corpus

Three ways to feed the twin, in order of how most people do it:

1. **The self-interview (primary).** This is the hero path. Open the onboarding
   interview from `/admin` and just talk — by voice (Gemini Live) or text. The
   twin asks about your work; you answer; paste a link and it reads the page. When
   you're done it normalizes the transcript and distills it into
   `content/profile.md`, then re-indexes. You can have written nothing and still
   end up grounded. Re-interview anytime — newer answers win on conflict. See
   [`/add-to-corpus`](skills.md) for the agent-driven version.

2. **`/admin` → Corpus.** Upload a `.md`, `.txt`, or `.pdf`; import a URL; or write
   a note in the full-page editor. The Corpus Studio also shows your **twin map**
   (a force-directed graph of how your memories connect) and a table of every
   document. Adding a file re-indexes for you.

3. **`content/` + re-index.** Drop files straight into `content/` (markdown / txt
   / pdf) and re-index. The most direct path for developers and for bulk edits.

Whichever you use, the corpus is plain files in `content/` — your source of truth,
no database.

---

## Update / re-index

After any corpus change, rebuild the retrieval index for your backend:

| Backend | Re-index |
| --- | --- |
| **Local vectors** | `npm run embed` — or **Re-index** in `/admin` → Settings |
| **Gemini File Search** | `npm run ingest -- <path>` (incremental) — or **Re-index** in `/admin` → Settings |
| **None** | nothing to index |

In `/admin` → Settings you can connect/test/disconnect keys, pick the backend,
and re-index without leaving the browser.

### Persistence on deploy

How a re-index survives a deploy depends on where the index lives:

- **Local vectors, committed.** Run `npm run embed` locally and **commit
  `content/.vectors.json`** — it ships with your deploy and is read at runtime.
  This is the simplest path: git is the database. (The `vercel-build` script also
  runs `npm run embed` at build time if a Gemini key is present in the host env.)

- **Vercel Blob, runtime-writable.** Set `BLOB_READ_WRITE_TOKEN` and the index —
  *and* any corpus files added live — persist to Vercel Blob. Now **Re-index in
  the deployed `/admin` works with no redeploy**: the new vectors are written to
  Blob and read on the next turn. This is what lets a deployed, no-database twin
  keep learning. Blob files override the bundled ones of the same name and the two
  are merged on read.

- **Gemini File Search.** Nothing to persist — the store is managed by Google.
  Just keep `GEMINI_FILE_SEARCH_STORE_NAME` set in your host env.

For the deployed-admin story (git-mode config + Blob corpus), see
[`docs/deploy.md`](deploy.md).

---

## Advanced: bring your own vector database

> **This is an optional, fork-it-yourself path — not a shipped core backend.** For
> a portfolio-sized corpus, **local vectors or File Search is simpler and cheaper**.
> Reach for a database only if you specifically want to own and host your
> embeddings, or already run one.

`RagBackend` (`lib/rag/types.ts`) is the seam. It's a two-method interface —
`retrieve(query, { topK }) => RagChunk[]` and a `ready` flag — and *nothing* in
the rest of the app assumes where the vectors live. That's deliberate: you can add
a backend that stores + searches your embeddings in a real vector database, behind
the same seam, **in your fork**, without touching the chat engine.

Twinfolio ships a bundled Claude Code skill to scaffold exactly this:

```
/add-vector-db
```

It walks you through picking a provider, writes a `RagBackend` adapter
(`lib/rag/<id>.ts`) and an ingest script (`scripts/ingest-<id>.ts`) that mirror
the local-vectors reference, extends the `rag.backend` enum, and wires the new
case into `getRagBackend()`. It uses the existing `embedQuery` / `embedDocuments`
helpers so your stored vectors match the query vectors (768-dim,
`gemini-embedding-001`), and it keeps the project's rules: the default stays
no-database, the keyless demo keeps working, and the new backend **degrades
gracefully** (returns `[]`, never throws) when its env isn't set.

Providers the skill knows the recipe for — each added to **your** fork, with
**your** provider SDK and creds:

| Provider | Shape |
| --- | --- |
| **Supabase / Postgres + pgvector** | a `vector(768)` column + a cosine top-K RPC (the reference recipe) |
| **Pinecone** | a managed index, dimension 768, cosine |
| **Qdrant** | a collection, 768-dim, cosine |
| **Weaviate** | a class with a vector index |
| **MongoDB Atlas** | a `$vectorSearch` aggregation over a 768-dim index |
| **Convex** | a `vectorIndex` inside a Convex function |

These are **not** core Twinfolio backends — there's no shipped Supabase/Pinecone/
Convex integration in this repo. The provider SDK is a dependency *you* add to
your fork; it's your choice and your maintenance. The seam makes it clean; the
skill makes it quick. But the honest recommendation for a personal portfolio is
to stay on the default.
