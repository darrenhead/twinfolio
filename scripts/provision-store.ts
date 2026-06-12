/**
 * provision-store.ts — create a Gemini File Search store and ingest the whole
 * corpus directory (config.rag.contentDir) into it.
 *
 * Run with: `npm run provision-store`
 *
 * Idempotent: tracks each ingested file's sha256 in .twinfolio-ingest.json and
 * skips files whose content hasn't changed. After it finishes it prints the
 * store name — copy that into GEMINI_FILE_SEARCH_STORE_NAME in .env.local.
 *
 * Degrade-safe: with no Gemini key it prints a clear message and exits(1)
 * (rather than throwing a stack trace).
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
import { config } from "@/lib/config";
import { resolveGeminiApiKey } from "@/lib/rag/types";
import { CORPUS_EXTS, MULTIMODAL_EMBEDDING_MODEL, mimeTypeForPath } from "@/lib/rag/corpus-formats";
import { isSampleFile } from "@/lib/rag/example-corpus";

type UploadOperation = Operation<UploadToFileSearchStoreResponse>;

const ROOT = process.cwd();
const MANIFEST_PATH = join(ROOT, ".twinfolio-ingest.json");
const SUPPORTED_EXT = new Set<string>(CORPUS_EXTS);
const POLL_INTERVAL_MS = 2000;
const POLL_TIMEOUT_MS = 5 * 60 * 1000;

type Manifest = {
  storeName: string;
  /** relativePath -> sha256 of the last successfully ingested content. */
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

/**
 * Upload changed files into the store, updating the manifest as it goes.
 * Returns the number of files actually uploaded.
 */
export async function ingestFiles(
  ai: GoogleGenAI,
  storeName: string,
  files: string[],
  manifest: Manifest,
): Promise<number> {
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
  return uploaded;
}

async function main(): Promise<void> {
  const apiKey = resolveGeminiApiKey();
  if (!apiKey) {
    console.error(
      "\n✗ No Gemini API key found.\n" +
        "  Set GEMINI_API_KEY (or GOOGLE_API_KEY / GOOGLE_GENERATIVE_AI_API_KEY) in .env.local.\n" +
        "  Get one at https://aistudio.google.com/apikey\n",
    );
    process.exit(1);
  }

  const contentDir = resolve(ROOT, config.rag.contentDir);
  // Exclude the shipped sample corpus (sentinel-tagged demo files) exactly like
  // the in-app provision route — the example owner's bio must never land in a
  // real store. isSampleFile is the SAME shared check the route uses.
  const all = walk(contentDir);
  const files = all.filter((f) => !isSampleFile(f));
  const sampleCount = all.length - files.length;
  if (sampleCount > 0) {
    console.log(`Skipping ${sampleCount} shipped sample file(s) (sentinel-tagged demo content).`);
  }
  if (files.length === 0) {
    console.error(
      `\n✗ No corpus files found in "${config.rag.contentDir}"` +
        (sampleCount > 0 ? " (the shipped demo samples are excluded)" : "") +
        ".\n  Add documents (.md / .txt / .pdf / .docx / images …) there, then re-run.\n",
    );
    process.exit(1);
  }

  const ai = new GoogleGenAI({ apiKey });
  const manifest = loadManifest();

  // Resolve an existing store BEFORE ever creating one — matching the in-app
  // route's + scripts/ingest.ts's precedence: env var, then config
  // (twinfolio.json), then the machine-local manifest. Prevents a second
  // machine (or a wiped .env.local) from silently provisioning a duplicate,
  // billable store when the app already created one.
  let storeName =
    process.env.GEMINI_FILE_SEARCH_STORE_NAME || config.rag.storeName || manifest.storeName;
  if (storeName) {
    console.log(`Using existing File Search store: ${storeName}`);
    // Keep the manifest's store pointer in sync with the store we're using.
    // A pointer CHANGE also invalidates the recorded hashes — they describe
    // what was ingested into the OLD store, so everything must re-upload.
    if (manifest.storeName !== storeName) {
      manifest.storeName = storeName;
      manifest.files = {};
      saveManifest(manifest);
    }
  } else {
    const displayName = `${config.site.name}-corpus`;
    console.log(`Creating File Search store "${displayName}"…`);
    // Multimodal embedding model so images (PNG/JPEG) ground, not just text.
    const store = await ai.fileSearchStores.create({
      config: { displayName, embeddingModel: MULTIMODAL_EMBEDDING_MODEL },
    });
    storeName = store.name ?? "";
    if (!storeName) throw new Error("Store created but no name was returned.");
    manifest.storeName = storeName;
    manifest.files = {}; // new store -> nothing ingested yet
    saveManifest(manifest);
    console.log(`Created: ${storeName}`);
  }

  console.log(`\nIngesting ${files.length} file(s) from ${config.rag.contentDir}/ …`);
  const uploaded = await ingestFiles(ai, storeName, files, manifest);

  console.log(
    `\n✓ Done. Uploaded ${uploaded} new/changed file(s); ` +
      `${files.length - uploaded} unchanged.\n`,
  );
  console.log("Next step — add this to your .env.local:\n");
  console.log(`  GEMINI_FILE_SEARCH_STORE_NAME=${storeName}\n`);
}

main().catch((err) => {
  console.error("\n✗ provision-store failed:", err);
  process.exit(1);
});
