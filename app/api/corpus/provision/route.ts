import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";
import { NextResponse } from "next/server";
import {
  GoogleGenAI,
  type Operation,
  type UploadToFileSearchStoreResponse,
} from "@google/genai";

import { isAdminRequest } from "@/lib/auth/admin";
import { config } from "@/lib/config";
import { resolveGeminiApiKey } from "@/lib/rag/types";
import { canWriteEnv, setEnvLocalKeys } from "@/lib/keys/env-file";

// Creates a File Search store + uploads files — server-only, can run long.
export const runtime = "nodejs";
export const maxDuration = 300;

type UploadOperation = Operation<UploadToFileSearchStoreResponse>;

const SUPPORTED_EXT = new Set([".md", ".mdx", ".txt", ".pdf"]);
const POLL_INTERVAL_MS = 2000;
const POLL_TIMEOUT_MS = 5 * 60 * 1000;

/** Recursively collect supported corpus files under `dir`. */
function walk(dir: string): string[] {
  const out: string[] = [];
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    if (entry.startsWith(".")) continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...walk(full));
    } else if (SUPPORTED_EXT.has(extname(entry).toLowerCase())) {
      out.push(full);
    }
  }
  return out;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/** Poll a long-running upload operation until it's done (or times out). */
async function waitForOperation(ai: GoogleGenAI, operation: UploadOperation): Promise<void> {
  let op: UploadOperation = operation;
  const deadline = Date.now() + POLL_TIMEOUT_MS;
  while (!op.done) {
    if (Date.now() > deadline) {
      throw new Error("Timed out waiting for the upload operation to finish.");
    }
    await sleep(POLL_INTERVAL_MS);
    op = await ai.operations.get({ operation: op });
  }
  if (op.error) {
    throw new Error(`Upload operation failed: ${JSON.stringify(op.error)}`);
  }
}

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

  const apiKey = resolveGeminiApiKey();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "No Gemini API key found. Set GEMINI_API_KEY in .env.local (dev) or your host's environment (prod) first.",
      },
      { status: 400 },
    );
  }

  const contentDir = resolve(process.cwd(), config.rag.contentDir);

  // Stage the pasted "your story" into the corpus before indexing. Sent in the
  // request body (not yet persisted to config during onboarding). Dev-only —
  // the serverless fs is read-only, so guard on canWriteEnv().
  const body = (await req.json().catch(() => ({}))) as { seedText?: string };
  const seed = (body.seedText ?? "").trim();
  if (seed && canWriteEnv()) {
    try {
      mkdirSync(contentDir, { recursive: true });
      writeFileSync(join(contentDir, "your-story.md"), seed, "utf8");
    } catch (err) {
      console.warn("[api/corpus/provision] couldn't write your-story.md:", err);
    }
  }

  const files = walk(contentDir);
  if (files.length === 0) {
    return NextResponse.json(
      {
        error: `No corpus files found in "${config.rag.contentDir}". Add .md / .mdx / .txt / .pdf files there, then try again.`,
      },
      { status: 400 },
    );
  }

  try {
    const ai = new GoogleGenAI({ apiKey });

    const displayName = `${config.site.name}-corpus`;
    const store = await ai.fileSearchStores.create({ config: { displayName } });
    const storeName = store.name ?? "";
    if (!storeName) {
      return NextResponse.json(
        { error: "The File Search store was created but returned no name." },
        { status: 502 },
      );
    }

    let indexed = 0;
    for (const file of files) {
      const op = await ai.fileSearchStores.uploadToFileSearchStore({
        fileSearchStoreName: storeName,
        file,
        config: { displayName: relative(process.cwd(), file) },
      });
      await waitForOperation(ai, op);
      indexed += 1;
    }

    // Dev: persist so the store is wired up with no restart. Prod: read-only fs,
    // so return the name with a note to set the env var on the host.
    if (canWriteEnv()) {
      setEnvLocalKeys({ GEMINI_FILE_SEARCH_STORE_NAME: storeName });
      return NextResponse.json({
        ok: true,
        storeName,
        indexed,
        note: "Saved GEMINI_FILE_SEARCH_STORE_NAME to .env.local. A brief dev-server env reload may be needed.",
      });
    }

    return NextResponse.json({
      ok: true,
      storeName,
      indexed,
      note: `Store created and indexed. Set GEMINI_FILE_SEARCH_STORE_NAME=${storeName} in your host's environment variables.`,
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
