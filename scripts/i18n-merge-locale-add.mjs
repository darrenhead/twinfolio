#!/usr/bin/env node
// Merge each translated round-2 fragment (messages/_add_<loc>.json) into its
// locale file (messages/<loc>.json), then remove the temp _add files.
// Run after the incremental translation workflow completes.

import { readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";

const LOCALES = ["es", "zh", "hi", "pt", "fr", "de", "ja", "ko", "ru", "it"];

// Defensive: expand any dotted keys a translator may have emitted into nested
// objects before merging (next-intl treats dots as nesting).
function expand(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    const val = v && typeof v === "object" && !Array.isArray(v) ? expand(v) : v;
    const parts = k.split(".");
    let cur = out;
    for (let i = 0; i < parts.length - 1; i++) {
      if (cur[parts[i]] == null || typeof cur[parts[i]] !== "object") cur[parts[i]] = {};
      cur = cur[parts[i]];
    }
    const leaf = parts[parts.length - 1];
    cur[leaf] =
      val && typeof val === "object" && cur[leaf] && typeof cur[leaf] === "object"
        ? { ...cur[leaf], ...val }
        : val;
  }
  return out;
}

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

for (const loc of LOCALES) {
  const fragPath = `messages/_add_${loc}.json`;
  const locPath = `messages/${loc}.json`;
  if (!existsSync(fragPath)) {
    console.log(`  ${loc}: NO fragment (translation missing) — will be backfilled from en`);
    continue;
  }
  const frag = expand(JSON.parse(readFileSync(fragPath, "utf8")));
  const locale = JSON.parse(readFileSync(locPath, "utf8"));
  const merged = deepMerge(locale, frag);
  writeFileSync(locPath, JSON.stringify(merged, null, 2) + "\n");
  console.log(`  ${loc}: merged round-2 keys`);
}

// Clean up temp files.
for (const f of ["messages/_add.json", ...LOCALES.map((l) => `messages/_add_${l}.json`)]) {
  if (existsSync(f)) rmSync(f);
}
console.log("merged + cleaned temp _add files");
