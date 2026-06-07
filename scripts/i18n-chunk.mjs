#!/usr/bin/env node
// Split/merge helper for translating a large message catalog without writing
// the whole ~71KB file in one shot (which can truncate). Splits messages/en.json
// into one small per-namespace chunk file, then reassembles a locale from the
// (translated) chunk files in en's exact namespace + key order.
//
// Usage:
//   node scripts/i18n-chunk.mjs split <locale>   # write messages/.tmp-<loc>/NN-<ns>.json from en
//   node scripts/i18n-chunk.mjs merge <locale>   # reassemble messages/<loc>.json, drop the tmp dir
//
// Each chunk file is the bare namespace object (e.g. the value of en.chat), so a
// translator edits only string VALUES and never has to keep the outer braces or
// key names valid across a huge file.

import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const messagesDir = join(root, "messages");

const [, , mode, locale] = process.argv;
if (!mode || !locale || !["split", "merge"].includes(mode)) {
  console.error("Usage: node scripts/i18n-chunk.mjs <split|merge> <locale>");
  process.exit(1);
}

const en = JSON.parse(readFileSync(join(messagesDir, "en.json"), "utf8"));
const namespaces = Object.keys(en); // insertion order = en's order
const tmpDir = join(messagesDir, `.tmp-${locale}`);
const pad = (i) => String(i).padStart(2, "0");

if (mode === "split") {
  if (!existsSync(tmpDir)) mkdirSync(tmpDir);
  namespaces.forEach((ns, i) => {
    const file = join(tmpDir, `${pad(i)}-${ns}.json`);
    writeFileSync(file, JSON.stringify(en[ns], null, 2) + "\n");
  });
  console.log(`split: ${namespaces.length} chunk(s) → ${tmpDir}`);
  console.log("Translate each chunk's string VALUES in place, then run merge.");
} else {
  if (!existsSync(tmpDir)) {
    console.error(`merge: ${tmpDir} not found — run split first.`);
    process.exit(1);
  }
  const files = readdirSync(tmpDir).filter((f) => f.endsWith(".json")).sort();
  const out = {};
  // Rebuild in en's namespace order so the merged file matches en exactly.
  namespaces.forEach((ns, i) => {
    const file = join(tmpDir, `${pad(i)}-${ns}.json`);
    if (!existsSync(file)) {
      console.error(`merge: missing chunk for "${ns}" (${file})`);
      process.exit(1);
    }
    out[ns] = JSON.parse(readFileSync(file, "utf8"));
  });
  writeFileSync(join(messagesDir, `${locale}.json`), JSON.stringify(out, null, 2) + "\n");
  rmSync(tmpDir, { recursive: true, force: true });
  console.log(`merge: ${files.length} chunk(s) → messages/${locale}.json (tmp dir removed)`);
}
