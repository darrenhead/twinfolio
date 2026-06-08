import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

import { isAdminRequest } from "@/lib/auth/admin";
import { isSameOrigin } from "@/lib/auth/same-origin";
import { config } from "@/lib/config";
import { hasOpenRouter } from "@/lib/ai/openrouter";
import { resolveGeminiApiKey } from "@/lib/rag/types";
import { getOrCreateStore, uploadFilesToStore, walkCorpus } from "@/lib/rag/file-search-index";
import { buildLocalIndex } from "@/lib/rag/local-index";
import { canWriteVectors } from "@/lib/rag/vectors-file";
import { writeCorpusFile } from "@/lib/rag/corpus-store";
import { SAMPLE_SENTINEL } from "@/lib/rag/example-corpus";
import { canWriteEnv, setEnvLocalKeys } from "@/lib/keys/env-file";

/** A shipped DEMO sample (sentinel-marked) — excluded from indexing so the
 *  example owner's bio never grounds a real twin. Text files only; never throws. */
function isSampleFile(path: string): boolean {
  if (!/\.(md|mdx|txt)$/i.test(path)) return false;
  try {
    return readFileSync(path, "utf8").includes(SAMPLE_SENTINEL);
  } catch {
    return false;
  }
}

// Creates a File Search store + uploads files — server-only, can run long.
export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * POST /api/corpus/provision — create a Gemini File Search store and index
 * the whole corpus directory into it at runtime (admin-gated).
 *
 * Mirrors scripts/provision-store.ts. In dev it persists the resulting store
 * name to .env.local (GEMINI_FILE_SEARCH_STORE_NAME); in production it still
 * creates + indexes but returns the name with a note to set the env var on the
 * host, since the filesystem is read-only.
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
  };
  const seed = (body.seedText ?? "").trim();
  const backend =
    body.backend === "local" || body.backend === "filesearch"
      ? body.backend
      : config.rag.backend;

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
            "Indexing is read-only on this host. Add Vercel Blob (set BLOB_READ_WRITE_TOKEN) to update without a redeploy, or run `npm run embed` locally and commit content/.vectors.json.",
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

    const indexed = await uploadFilesToStore(ai, storeName, files);

    // Dev: persist so the store is wired up with no restart. Prod: read-only fs,
    // so return the name with a note to set the env var on the host.
    if (canWriteEnv()) {
      if (!reused) {
        setEnvLocalKeys({ GEMINI_FILE_SEARCH_STORE_NAME: storeName });
        // Make the new store live in THIS process so retrieval + further uploads
        // use it right away (config.rag.storeName reads env) — no restart needed.
        process.env.GEMINI_FILE_SEARCH_STORE_NAME = storeName;
      }
      return NextResponse.json({
        ok: true,
        storeName,
        indexed,
        reused,
        note: reused
          ? "Re-indexed into your existing store."
          : "Saved GEMINI_FILE_SEARCH_STORE_NAME to .env.local. A brief dev-server env reload may be needed.",
      });
    }

    return NextResponse.json({
      ok: true,
      storeName,
      indexed,
      reused,
      note: reused
        ? "Re-indexed into your existing store."
        : `Store created and indexed. Set GEMINI_FILE_SEARCH_STORE_NAME=${storeName} in your host's environment variables.`,
    });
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
