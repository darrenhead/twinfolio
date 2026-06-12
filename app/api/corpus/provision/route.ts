import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

import { isAdminRequest } from "@/lib/auth/admin";
import { isSameOrigin } from "@/lib/auth/same-origin";
import { config } from "@/lib/config";
import { githubAuthFromCookie } from "@/lib/config/github-auth";
import { hasOpenRouter } from "@/lib/ai/openrouter";
import { resolveGeminiApiKey } from "@/lib/rag/types";
import {
  corpusDisplayName,
  deleteDocsByDisplayNames,
  getOrCreateStore,
  persistStoreName,
  uploadFilesToStore,
  walkCorpus,
} from "@/lib/rag/file-search-index";
import { buildLocalIndex } from "@/lib/rag/local-index";
import { canWriteVectors } from "@/lib/rag/vectors-file";
import { canWriteCorpus, writeCorpusFile } from "@/lib/rag/corpus-store";
import { isSampleFile } from "@/lib/rag/example-corpus";
import { canWriteEnv } from "@/lib/keys/env-file";

// Creates a File Search store + uploads files — server-only, can run long.
export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * POST /api/corpus/provision — create a Gemini File Search store and index
 * the whole corpus directory into it at runtime (admin-gated).
 *
 * Mirrors scripts/provision-store.ts. A newly created store's name is persisted
 * via persistStoreName (live process.env + .env.local in dev + twinfolio.json
 * through the ConfigStore); when none of those can stick (read-only host, no
 * git-mode), the response note tells the owner to set the env var on the host.
 */
export async function POST(req: Request) {
  if (!isAdminRequest(req)) {
    return NextResponse.json({ error: "admin_locked" }, { status: 401 });
  }
  if (!isSameOrigin(req)) {
    return NextResponse.json({ error: "bad_origin" }, { status: 403 });
  }

  const contentDir = resolve(process.cwd(), config.rag.contentDir);

  // The pasted "your story" from onboarding (not yet persisted to config), plus
  // an OPTIONAL backend override so onboarding can provision File Search BEFORE
  // the chosen backend is saved to twinfolio.json (the owner picked Gemini for
  // PDFs/docs). Falls back to the persisted config.rag.backend. Owner-gated above.
  const body = (await req.json().catch(() => ({}))) as {
    seedText?: string;
    backend?: "local" | "filesearch";
    saveOnly?: boolean;
  };
  const seed = (body.seedText ?? "").trim();
  const backend =
    body.backend === "local" || body.backend === "filesearch"
      ? body.backend
      : config.rag.backend;

  // ── Save-only: persist the typed "your story" with NO key and NO embedding,
  //    so the wizard's "Save & continue" never silently discards hand-typed
  //    text (it lands in content/your-story.md exactly like a full provision
  //    would write it; indexing happens on the next provision/re-index).
  //    Existing callers that omit `saveOnly` are unchanged.
  if (body.saveOnly === true) {
    if (!seed) {
      return NextResponse.json(
        { error: "no_seed", message: "Nothing to save — the story text was empty." },
        { status: 400 },
      );
    }
    if (!canWriteCorpus()) {
      return NextResponse.json(
        {
          error: "read_only",
          message:
            "This host can't store new corpus files. Add Vercel Blob (set BLOB_READ_WRITE_TOKEN), or commit the text to content/ in the repo.",
        },
        { status: 400 },
      );
    }
    try {
      await writeCorpusFile("your-story.md", seed);
      return NextResponse.json({
        ok: true,
        saved: true,
        indexed: false,
        note: "Saved your story to content/your-story.md — it will be indexed on the next re-index.",
      });
    } catch (err) {
      console.error("[api/corpus/provision] save-only write failed:", err);
      return NextResponse.json(
        { error: "write_failed", message: err instanceof Error ? err.message : String(err) },
        { status: 500 },
      );
    }
  }

  // ── Local backend: write the seed to the corpus store, rebuild the embeddings
  //    index, and return. Persists to Vercel Blob in prod (updatable with NO
  //    redeploy) or the content dir in dev — never the File Search store.
  //    Embeddings run through OpenRouter, so this branch needs an OpenRouter key
  //    (the same one that powers chat) — NOT a Gemini key.
  if (backend === "local") {
    if (!hasOpenRouter()) {
      return NextResponse.json(
        {
          error: "no_key",
          message:
            "Local embeddings need an OpenRouter API key. Set OPENROUTER_API_KEY in .env.local (dev) or your host's environment (prod) first.",
        },
        { status: 400 },
      );
    }
    if (!canWriteVectors()) {
      return NextResponse.json(
        {
          error: "read_only",
          message:
            "Indexing is read-only on this host. Add Vercel Blob (set BLOB_READ_WRITE_TOKEN) to update without a redeploy — otherwise the index is rebuilt automatically at deploy time (`npm run embed` runs on every Vercel build when OPENROUTER_API_KEY is set).",
        },
        { status: 400 },
      );
    }
    try {
      if (seed) await writeCorpusFile("your-story.md", seed);
      const r = await buildLocalIndex();
      const where = r.where === "blob" ? "Vercel Blob" : `${config.rag.contentDir}/.vectors.json`;
      return NextResponse.json({
        ok: true,
        backend: "local",
        indexed: r.chunkCount,
        note: `Embedded ${r.chunkCount} chunk${r.chunkCount === 1 ? "" : "s"} from ${r.fileCount} file${
          r.fileCount === 1 ? "" : "s"
        } → ${where} (${(r.bytes / 1024).toFixed(0)} KB).`,
      });
    } catch (err) {
      console.error("[api/corpus/provision] local index failed:", err);
      return NextResponse.json(
        { error: "index_failed", message: "Couldn't build the local index — check the server logs." },
        { status: 502 },
      );
    }
  }

  // ── File Search backend: the managed store is a Gemini feature, so THIS branch
  //    (unlike local) needs a Gemini key.
  const apiKey = resolveGeminiApiKey();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "No Gemini API key found. File Search is a Gemini feature — set GEMINI_API_KEY in .env.local (dev) or your host's environment (prod), or switch the retrieval backend to Local vectors.",
      },
      { status: 400 },
    );
  }

  // Stage the seed (content/ in dev, tmp in prod), then upload everything to the
  // managed store.
  const extraFiles: string[] = [];
  if (seed) {
    try {
      if (canWriteEnv()) {
        mkdirSync(contentDir, { recursive: true });
        writeFileSync(join(contentDir, "your-story.md"), seed, "utf8");
      } else {
        const tmp = join(tmpdir(), "twinfolio-your-story.md");
        writeFileSync(tmp, seed, "utf8");
        extraFiles.push(tmp);
      }
    } catch (err) {
      console.warn("[api/corpus/provision] couldn't stage your-story.md:", err);
    }
  }

  const files = [...walkCorpus(contentDir).filter((f) => !isSampleFile(f)), ...extraFiles];
  if (files.length === 0) {
    return NextResponse.json(
      {
        error: `No corpus files found in "${config.rag.contentDir}". Add documents (.md / .txt / .pdf / .docx / images …) there, then try again.`,
      },
      { status: 400 },
    );
  }

  try {
    const ai = new GoogleGenAI({ apiKey });

    // Reuse an already-provisioned store (mirrors scripts/provision-store.ts) so
    // re-running — a double-click, a retry, a re-opened wizard — re-indexes into
    // the existing store instead of leaking a fresh, orphaned, billable one. A
    // fresh store is created with a multimodal embedding model (images ground).
    const { storeName, created } = await getOrCreateStore(
      ai,
      `${config.site.name}-corpus`,
      config.rag.storeName,
    );
    if (!storeName) {
      return NextResponse.json(
        { error: "The File Search store was created but returned no name." },
        { status: 502 },
      );
    }
    const reused = !created;

    // Persist a NEW store's name everywhere the app reads it (live process.env,
    // .env.local in dev, twinfolio.json via the ConfigStore) so retries, second
    // machines, and redeploys reuse it instead of provisioning a duplicate.
    // Done BEFORE the long upload: a mid-upload failure or a parallel upload
    // must never orphan the store or race a second one into existence.
    let persistedToConfig = false;
    if (created) {
      const auth = githubAuthFromCookie(req.headers.get("cookie"));
      persistedToConfig = (await persistStoreName(storeName, auth)).persistedToConfig;
    }

    // Replace-by-name: drop the store's existing copies of the files we're
    // about to upload, so Re-index replaces documents instead of stacking
    // duplicate chunks (File Search uploads are purely additive). A fresh
    // store has nothing to replace. Best-effort — a delete failure logs and
    // the upload still proceeds.
    if (reused) {
      await deleteDocsByDisplayNames(ai, storeName, files.map(corpusDisplayName));
    }

    const indexed = await uploadFilesToStore(ai, storeName, files);

    const note = reused
      ? "Re-indexed into your existing store."
      : canWriteEnv()
        ? persistedToConfig
          ? "Saved the store name to .env.local and twinfolio.json — live now, no restart needed."
          : "Saved GEMINI_FILE_SEARCH_STORE_NAME to .env.local — live now, no restart needed."
        : persistedToConfig
          ? "Store created and indexed; the store name was saved to your config."
          : `Store created and indexed. Set GEMINI_FILE_SEARCH_STORE_NAME=${storeName} in your host's environment variables.`;

    return NextResponse.json({ ok: true, storeName, indexed, reused, note });
  } catch (err) {
    console.error("[api/corpus/provision] provisioning failed:", err);
    return NextResponse.json(
      {
        error: "provision_failed",
        message: err instanceof Error ? err.message : String(err),
      },
      { status: 502 },
    );
  }
}
