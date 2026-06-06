/**
 * ingest.ts — add or sync a single file or directory into an EXISTING Gemini
 * File Search store, idempotently (skips unchanged files by sha256).
 *
 * Run with: `npm run ingest -- <path/to/file-or-dir>`
 *
 * Requires GEMINI_FILE_SEARCH_STORE_NAME to be set (run `npm run provision-store`
 * first to create the store). Degrade-safe: missing key / store / path each
 * print a clear message and exit(1) instead of throwing.
 */
import { createHash } from "node:crypto";
import {
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join, relative, resolve, extname } from "node:path";
import {
  GoogleGenAI,
  type Operation,
  type UploadToFileSearchStoreResponse,
} from "@google/genai";
import { resolveGeminiApiKey } from "@/lib/rag/types";
import { CORPUS_EXTS, mimeTypeForPath } from "@/lib/rag/corpus-formats";

type UploadOperation = Operation<UploadToFileSearchStoreResponse>;

const ROOT = process.cwd();
const MANIFEST_PATH = join(ROOT, ".twinfolio-ingest.json");
const SUPPORTED_EXT = new Set<string>(CORPUS_EXTS);
const POLL_INTERVAL_MS = 2000;
const POLL_TIMEOUT_MS = 5 * 60 * 1000;

type Manifest = {
  storeName: string;
  files: Record<string, string>;
};

function loadManifest(): Manifest {
  try {
    const raw = JSON.parse(readFileSync(MANIFEST_PATH, "utf-8")) as Partial<Manifest>;
    return { storeName: raw.storeName ?? "", files: raw.files ?? {} };
  } catch {
    return { storeName: "", files: {} };
  }
}

function saveManifest(m: Manifest): void {
  writeFileSync(MANIFEST_PATH, JSON.stringify(m, null, 2) + "\n", "utf-8");
}

function sha256(buf: Buffer): string {
  return createHash("sha256").update(buf).digest("hex");
}

/** Resolve an input path into a list of supported corpus files. */
function collect(inputPath: string): string[] {
  const full = resolve(ROOT, inputPath);
  if (!existsSync(full)) return [];
  const st = statSync(full);
  if (st.isFile()) {
    return SUPPORTED_EXT.has(extname(full).toLowerCase()) ? [full] : [];
  }
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      if (entry.startsWith(".")) continue;
      const p = join(dir, entry);
      const s = statSync(p);
      if (s.isDirectory()) walk(p);
      else if (SUPPORTED_EXT.has(extname(entry).toLowerCase())) out.push(p);
    }
  };
  walk(full);
  return out;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForOperation(
  ai: GoogleGenAI,
  operation: UploadOperation,
): Promise<void> {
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

async function main(): Promise<void> {
  const inputPath = process.argv[2];
  if (!inputPath) {
    console.error(
      "\n✗ Usage: npm run ingest -- <path/to/file-or-dir>\n",
    );
    process.exit(1);
  }

  const apiKey = resolveGeminiApiKey();
  if (!apiKey) {
    console.error(
      "\n✗ No Gemini API key found.\n" +
        "  Set GEMINI_API_KEY (or GOOGLE_API_KEY / GOOGLE_GENERATIVE_AI_API_KEY) in .env.local.\n",
    );
    process.exit(1);
  }

  const storeName =
    process.env.GEMINI_FILE_SEARCH_STORE_NAME || loadManifest().storeName;
  if (!storeName) {
    console.error(
      "\n✗ No File Search store configured.\n" +
        "  Run `npm run provision-store` first, then set GEMINI_FILE_SEARCH_STORE_NAME in .env.local.\n",
    );
    process.exit(1);
  }

  const files = collect(inputPath);
  if (files.length === 0) {
    console.error(
      `\n✗ No supported corpus files (text, PDF, Office docs, or PNG/JPEG images) found at "${inputPath}".\n`,
    );
    process.exit(1);
  }

  const ai = new GoogleGenAI({ apiKey });
  const manifest = loadManifest();
  // Keep the manifest's store pointer in sync with the store we're ingesting to.
  if (manifest.storeName !== storeName) {
    manifest.storeName = storeName;
    saveManifest(manifest);
  }

  console.log(`Ingesting ${files.length} file(s) into ${storeName} …`);
  let uploaded = 0;
  for (const file of files) {
    const rel = relative(ROOT, file);
    const content = readFileSync(file);
    const hash = sha256(content);
    if (manifest.files[rel] === hash) {
      console.log(`  ↳ skip (unchanged): ${rel}`);
      continue;
    }
    console.log(`  ↳ upload: ${rel}`);
    const op = await ai.fileSearchStores.uploadToFileSearchStore({
      fileSearchStoreName: storeName,
      file,
      config: { displayName: rel, mimeType: mimeTypeForPath(file) },
    });
    await waitForOperation(ai, op);
    manifest.files[rel] = hash;
    saveManifest(manifest);
    uploaded += 1;
  }

  console.log(
    `\n✓ Done. Uploaded ${uploaded} new/changed file(s); ` +
      `${files.length - uploaded} unchanged.\n`,
  );
}

main().catch((err) => {
  console.error("\n✗ ingest failed:", err);
  process.exit(1);
});
