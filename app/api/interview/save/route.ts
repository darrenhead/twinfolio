// ─────────────────────────────────────────────────────────────────────────────
// POST /api/interview/save — distil an interview transcript into first-person
// corpus notes, write that single file into the corpus, and index ONLY that new
// file into the Gemini File Search store.
//
// Mirrors app/api/corpus/provision/route.ts: same poll helper (2s/5-min), the
// same store reuse-vs-create logic, and the same dev-write-to-contentDir vs
// prod-stage-to-tmpdir() pattern (prod fs is read-only, so we stage to tmp and
// index THAT, returning the markdown so the client can commit it).
// ─────────────────────────────────────────────────────────────────────────────
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve, sep } from "node:path";
import { NextResponse } from "next/server";
import {
  GoogleGenAI,
  type Operation,
  type UploadToFileSearchStoreResponse,
} from "@google/genai";

import { isAdminRequest } from "@/lib/auth/admin";
import { isSameOrigin } from "@/lib/auth/same-origin";
import { config } from "@/lib/config";
import { distillTranscript } from "@/lib/interview/distill";
import { isValidLanguageCode, languageNameForCode } from "@/lib/interview/languages";
import { enrichmentCost } from "@/lib/interview/pricing";
import type { SaveRequest, SaveResult } from "@/lib/interview/types";
import { canWriteEnv, setEnvLocalKeys } from "@/lib/keys/env-file";
import { mimeTypeForPath, resolveGeminiApiKey } from "@/lib/rag/types";
import { buildLocalIndex } from "@/lib/rag/local-index";
import { canWriteVectors } from "@/lib/rag/vectors-file";
import { writeCorpusFile } from "@/lib/rag/corpus-store";

// Distil → write → index can run long (the upload op is polled). Keep parity
// with the provision route's runtime budget.
export const runtime = "nodejs";
export const maxDuration = 300;

type UploadOperation = Operation<UploadToFileSearchStoreResponse>;

const POLL_INTERVAL_MS = 2000;
const POLL_TIMEOUT_MS = 5 * 60 * 1000;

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
 * Build a filesystem-safe, unique markdown filename from an optional title.
 * Slugs the title (or "interview") to `a-z0-9-`, appends a compact UTC timestamp
 * so concurrent/repeat saves never collide, and adds `.md`.
 */
function buildFilename(title?: string): string {
  const base =
    (title ?? "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 64) || "interview";
  // 2026-06-01T12:34:56.789Z → 20260601T123456789Z
  const stamp = new Date().toISOString().replace(/[-:.]/g, "").replace(/Z$/, "Z");
  return `${base}-${stamp}.md`;
}

/**
 * POST /api/interview/save
 *
 * Request: SaveRequest { transcript: TranscriptEntry[], title?, mode? }.
 * Response: SaveResult { ok, file?, indexed?, storeName?, reused?, distilledChars?,
 *           enrichmentTokens?, enrichmentUsd?, markdown?, note?, error? }.
 *
 * Distils the transcript to first-person markdown, writes it (content dir in dev,
 * os.tmpdir() in prod), and indexes ONLY that one file into File Search. The
 * distilled markdown is always returned so the client can persist/commit it even
 * when indexing is skipped or the filesystem is read-only.
 */
export async function POST(req: Request): Promise<NextResponse> {
  if (!isAdminRequest(req)) {
    return NextResponse.json({ error: "admin_locked" }, { status: 401 });
  }
  if (!isSameOrigin(req)) {
    return NextResponse.json({ error: "bad_origin" }, { status: 403 });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as Partial<SaveRequest>;
    const transcript = Array.isArray(body.transcript) ? body.transcript : [];
    const hasContent = transcript.some((t) => t?.text && t.text.trim().length > 0);
    if (!hasContent) {
      return NextResponse.json({ error: "empty_transcript" }, { status: 400 });
    }
    // Bound the owner-supplied transcript before it reaches the model / fs.
    const totalChars = transcript.reduce((n, t) => n + (t?.text?.length ?? 0), 0);
    if (transcript.length > 500 || totalChars > 200_000) {
      return NextResponse.json({ error: "transcript_too_large" }, { status: 413 });
    }

    // Distil in the language the interview was conducted in (voice carries a
    // BCP-47 code; text passes "" → the model keeps the transcript's language).
    const rawLang = typeof body.language === "string" ? body.language.trim() : "";
    const languageName = isValidLanguageCode(rawLang) ? languageNameForCode(rawLang) : "";
    const { markdown } = await distillTranscript(transcript, { languageName });
    const distilledChars = markdown.length;
    const cost = enrichmentCost(distilledChars);

    const filename = buildFilename(body.title);

    // ── Local backend: persist the distilled file to the corpus store (Vercel
    //    Blob in prod → updatable with NO redeploy; content/ in dev) and rebuild
    //    the index. No File Search store involved.
    if (config.rag.backend === "local") {
      const base: SaveResult = {
        ok: true,
        file: filename,
        distilledChars,
        enrichmentTokens: cost.tokens,
        enrichmentUsd: cost.usd,
        markdown,
      };
      if (!canWriteVectors()) {
        return NextResponse.json({
          ...base,
          indexed: false,
          note: "Saved. Add Vercel Blob (set BLOB_READ_WRITE_TOKEN) to index without a redeploy, or run `npm run embed` locally and commit it.",
        });
      }
      try {
        await writeCorpusFile(filename, markdown);
        const r = await buildLocalIndex();
        return NextResponse.json({
          ...base,
          indexed: true,
          note: `Embedded into your local index — ${r.chunkCount} chunk${
            r.chunkCount === 1 ? "" : "s"
          } total${r.where === "blob" ? " (Vercel Blob)" : ""}.`,
        });
      } catch (err) {
        console.error("[api/interview/save] local index failed:", err);
        return NextResponse.json({
          ...base,
          indexed: false,
          note: "Distilled and saved, but local indexing failed — check the server logs and try again.",
        });
      }
    }

    // ── File Search backend: write the file (content/ in dev, tmp in prod) so it
    //    can be uploaded to the managed store. The markdown is returned so the
    //    client can commit it (it won't persist on the host between deploys).
    const writable = canWriteEnv();
    let absPath: string;
    let relPathForResponse: string;

    if (writable) {
      const contentDir = resolve(process.cwd(), config.rag.contentDir);
      mkdirSync(contentDir, { recursive: true });
      absPath = join(contentDir, filename);
      // Defense-in-depth: buildFilename() already yields a safe single component,
      // but never let the resolved path escape the content dir even if that changes.
      if (resolve(absPath) !== absPath || !resolve(absPath).startsWith(contentDir + sep)) {
        return NextResponse.json({ error: "bad_filename" }, { status: 400 });
      }
      writeFileSync(absPath, markdown, "utf8");
      relPathForResponse = relative(process.cwd(), absPath);
    } else {
      absPath = join(tmpdir(), filename);
      writeFileSync(absPath, markdown, "utf8");
      relPathForResponse = filename;
    }

    // No Gemini key → keep the distilled notes; just skip indexing.
    const apiKey = resolveGeminiApiKey();
    if (!apiKey) {
      const result: SaveResult = {
        ok: true,
        file: relPathForResponse,
        indexed: false,
        distilledChars,
        enrichmentTokens: cost.tokens,
        enrichmentUsd: cost.usd,
        markdown,
        note: "connect Gemini to index",
      };
      return NextResponse.json(result);
    }

    // Index ONLY the new file into File Search. Wrapped so an indexing failure
    // never loses the distilled markdown — we still return ok with indexed:false.
    try {
      const ai = new GoogleGenAI({ apiKey });

      // Reuse an already-provisioned store so repeat saves index into it instead
      // of leaking fresh, orphaned, billable stores (mirrors provision route).
      const existing = config.rag.storeName.trim();
      let storeName = existing;
      const reused = existing.length > 0;
      if (!storeName) {
        const displayName = `${config.site.name}-corpus`;
        const store = await ai.fileSearchStores.create({ config: { displayName } });
        storeName = store.name ?? "";
        if (!storeName) {
          throw new Error("The File Search store was created but returned no name.");
        }
        // Dev only: persist the new store so it's wired up with no restart.
        if (canWriteEnv()) {
          setEnvLocalKeys({ GEMINI_FILE_SEARCH_STORE_NAME: storeName });
        }
      }

      const op = await ai.fileSearchStores.uploadToFileSearchStore({
        fileSearchStoreName: storeName,
        file: absPath,
        config: { displayName: filename, mimeType: mimeTypeForPath(absPath) },
      });
      await waitForOperation(ai, op);

      const note = writable
        ? reused
          ? "Indexed into your existing store."
          : "Created a store and indexed your interview notes."
        : "Indexed, but the file won't persist in prod — commit the returned markdown.";

      const result: SaveResult = {
        ok: true,
        file: relPathForResponse,
        indexed: true,
        storeName,
        reused,
        distilledChars,
        enrichmentTokens: cost.tokens,
        enrichmentUsd: cost.usd,
        markdown,
        note,
      };
      return NextResponse.json(result);
    } catch (indexErr) {
      console.error("[api/interview/save] indexing failed:", indexErr);
      const result: SaveResult = {
        ok: true,
        file: relPathForResponse,
        indexed: false,
        distilledChars,
        enrichmentTokens: cost.tokens,
        enrichmentUsd: cost.usd,
        markdown,
        note: "Distilled and saved, but indexing failed — check the server logs and try saving again.",
      };
      return NextResponse.json(result);
    }
  } catch (err) {
    console.error("[api/interview/save] save failed:", err);
    return NextResponse.json(
      { error: "save_failed", message: "Couldn't complete the save. Check the server logs." },
      { status: 502 },
    );
  }
}
