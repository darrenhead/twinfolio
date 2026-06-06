/**
 * embed.ts — build the local embeddings index (content/.vectors.json).
 *
 * Run with: `npm run embed`
 *
 * Reads content/*.{md,mdx,txt}, chunks + embeds them via OpenRouter
 * (openai/text-embedding-3-small), and writes a single committable vectors file.
 * That file is what the "local" RAG backend searches at chat time (sub-1s, no
 * database). Re-run whenever the corpus changes, and commit content/.vectors.json
 * so it ships with the deploy.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Next loads .env.local for the app; a bare `tsx` run does not, so do it here.
try {
  const raw = readFileSync(join(process.cwd(), ".env.local"), "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (m && !(m[1] in process.env)) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
} catch {
  /* no .env.local — rely on the shell environment */
}

// Import after env is loaded so the config + key resolve correctly.
const { buildLocalIndex } = await import("@/lib/rag/local-index");
const { hasOpenRouter } = await import("@/lib/ai/openrouter");
const { config } = await import("@/lib/config");

// Build-safe: never fail a deploy build. Missing key / errors warn + exit 0
// (the app falls back to the committed file or persona-only retrieval).
if (!hasOpenRouter()) {
  console.warn(
    "\n[embed] No OpenRouter API key — skipping the local index build.\n" +
      "  Set OPENROUTER_API_KEY to enable it (the same key powers chat).\n",
  );
  process.exit(0);
}

try {
  const r = await buildLocalIndex();
  const fsPath = `${config.rag.contentDir}/.vectors.json`;
  const where = r.where === "blob" ? "Vercel Blob" : fsPath;
  const imgNote = r.imageCount > 0 ? ` (incl. ${r.imageCount} image${r.imageCount === 1 ? "" : "s"})` : "";
  console.log(
    `[embed] Embedded ${r.chunkCount} chunk${r.chunkCount === 1 ? "" : "s"} from ${r.fileCount} file${
      r.fileCount === 1 ? "" : "s"
    }${imgNote} → ${where} (${(r.bytes / 1024).toFixed(0)} KB)`,
  );
  if (r.where === "fs") {
    console.log(`[embed] Commit ${fsPath} so it ships with your deploy.`);
  }
} catch (err) {
  console.warn(
    "[embed] index build failed (continuing):",
    err instanceof Error ? err.message : String(err),
  );
  process.exit(0);
}
