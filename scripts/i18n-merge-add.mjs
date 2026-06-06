#!/usr/bin/env node
// Merge a round-2 extraction's NEW keys (`add`) into messages/en.json, and write
// the add-object to messages/_add.json so the incremental translators can read
// just the new keys. Usage: node scripts/i18n-merge-add.mjs <workflow-output-file>

import { readFileSync, writeFileSync } from "node:fs";

const outPath = process.argv[2];
const raw = readFileSync(outPath, "utf8").trim();
const parsed = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
const add = (parsed.result ?? parsed).add ?? {};

// Expand any dotted keys ("keys.openRouterKeyLabel") into nested objects, so
// next-intl (which treats dots as nesting) resolves them. Idempotent for
// already-nested input. Recurses into nested objects too.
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
function countLeaves(o) {
  let n = 0;
  for (const v of Object.values(o)) {
    if (v && typeof v === "object" && !Array.isArray(v)) n += countLeaves(v);
    else n++;
  }
  return n;
}

const en = JSON.parse(readFileSync("messages/en.json", "utf8"));
const expanded = expand(add);
const merged = deepMerge(en, expanded);
writeFileSync("messages/en.json", JSON.stringify(merged, null, 2) + "\n");
writeFileSync("messages/_add.json", JSON.stringify(expanded, null, 2) + "\n");
console.log("new keys added:", countLeaves(add));
console.log("en.json total keys:", countLeaves(merged));
console.log("namespaces touched:", Object.keys(add).join(", "));
