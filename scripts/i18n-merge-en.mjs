#!/usr/bin/env node
// One-shot: merge the extraction workflow's returned `en` catalog into
// messages/en.json, preserving the hand-seeded namespaces (common, languagePicker).
// Usage: node scripts/i18n-merge-en.mjs <workflow-output-file>

import { readFileSync, writeFileSync } from "node:fs";

const outPath = process.argv[2];
if (!outPath) {
  console.error("usage: node scripts/i18n-merge-en.mjs <workflow-output-file>");
  process.exit(1);
}

let raw = readFileSync(outPath, "utf8").trim();
// The output file is the workflow's JSON return value. Be tolerant of any
// leading/trailing noise by slicing to the outermost braces.
const first = raw.indexOf("{");
const last = raw.lastIndexOf("}");
if (first > 0 || last < raw.length - 1) raw = raw.slice(first, last + 1);

const parsed = JSON.parse(raw);
// The output file wraps the return value under `.result`.
const result = parsed.result ?? parsed;
const workflowEn = result.en ?? result;
if (Array.isArray(result.failed) && result.failed.length) {
  console.log("FAILED namespaces (no fragment):", result.failed.join(", "));
}

const seed = JSON.parse(readFileSync("messages/en.json", "utf8"));

function deepMerge(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) {
    if (v && typeof v === "object" && !Array.isArray(v) && a[k] && typeof a[k] === "object") {
      out[k] = deepMerge(a[k], v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

const merged = deepMerge(seed, workflowEn);
writeFileSync("messages/en.json", JSON.stringify(merged, null, 2) + "\n");

function countLeaves(obj) {
  let n = 0;
  for (const v of Object.values(obj)) {
    if (v && typeof v === "object" && !Array.isArray(v)) n += countLeaves(v);
    else n++;
  }
  return n;
}
console.log("namespaces:", Object.keys(merged).sort().join(", "));
console.log("total keys:", countLeaves(merged));
if (Array.isArray(result.failed) && result.failed.length) {
  console.log("FAILED namespaces (no fragment):", result.failed.join(", "));
}
