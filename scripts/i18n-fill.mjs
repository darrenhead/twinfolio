#!/usr/bin/env node
// Key-parity tool for the message catalogs. Compares every locale against
// messages/en.json (the source of truth) and:
//   - reports keys missing from each locale (and any extra keys),
//   - with --fill, copies missing keys' ENGLISH values into the locale so the
//     UI never renders a raw "namespace.key" path for a not-yet-translated key.
//
// Usage:
//   node scripts/i18n-fill.mjs          # report only
//   node scripts/i18n-fill.mjs --fill   # report + backfill missing keys from en

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const messagesDir = join(root, "messages");

// Keep in sync with lib/i18n/config.ts `locales` (minus the source, en).
const TARGET_LOCALES = [
  "zh", "es", "hi", "ar", "bn", "fr", "de", "ja", "pt", "ru",
  "tr", "it", "ko", "zh-Hant", "vi", "th", "id", "nl", "pl", "uk",
  "fa", "ur", "ms", "sw", "ta", "fil", "ro", "el", "he",
  "pa", "te", "mr", "cs", "hu", "sv", "da", "am", "km", "ne",
];

const fill = process.argv.includes("--fill");

/** All leaf key paths in an object, dot-joined. */
function keyPaths(obj, prefix = "") {
  const out = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) out.push(...keyPaths(v, path));
    else out.push(path);
  }
  return out;
}

function getPath(obj, path) {
  return path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

function setPath(obj, path, value) {
  const parts = path.split(".");
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const k = parts[i];
    if (cur[k] == null || typeof cur[k] !== "object") cur[k] = {};
    cur = cur[k];
  }
  cur[parts[parts.length - 1]] = value;
}

const enPath = join(messagesDir, "en.json");
if (!existsSync(enPath)) {
  console.error("messages/en.json not found — run extraction first.");
  process.exit(1);
}
const en = JSON.parse(readFileSync(enPath, "utf8"));
const enKeys = keyPaths(en);
console.log(`en.json: ${enKeys.length} keys`);

let problems = 0;
for (const loc of TARGET_LOCALES) {
  const p = join(messagesDir, `${loc}.json`);
  if (!existsSync(p)) {
    console.log(`  ${loc}: MISSING FILE`);
    problems++;
    continue;
  }
  const data = JSON.parse(readFileSync(p, "utf8"));
  const have = new Set(keyPaths(data));
  const missing = enKeys.filter((k) => !have.has(k));
  const extra = [...have].filter((k) => !enKeys.includes(k));
  // Values present but emptied in the locale while non-empty in en (an
  // accidental drop — would truncate a sentence-fragment string).
  const emptied = enKeys.filter((k) => {
    const ev = getPath(en, k);
    const lv = getPath(data, k);
    return typeof ev === "string" && ev.trim() !== "" && typeof lv === "string" && lv.trim() === "";
  });
  if (missing.length === 0 && extra.length === 0 && emptied.length === 0) {
    console.log(`  ${loc}: ✓ parity (${have.size} keys)`);
    continue;
  }
  console.log(`  ${loc}: missing ${missing.length}, extra ${extra.length}, emptied ${emptied.length}`);
  if (missing.length || emptied.length) problems++;
  if (fill && (missing.length || emptied.length)) {
    for (const k of [...missing, ...emptied]) setPath(data, k, getPath(en, k));
    writeFileSync(p, JSON.stringify(data, null, 2) + "\n");
    console.log(`    ↳ backfilled ${missing.length + emptied.length} keys from en`);
  }
}

if (!fill && problems) {
  console.log(`\n${problems} locale(s) need attention. Re-run with --fill to backfill from en.`);
}
console.log("done");
