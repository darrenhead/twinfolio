#!/usr/bin/env node
// Translation quality scan: flags values in each locale that look UNTRANSLATED
// (identical to English AND an English-looking phrase) — catching cases like a
// translator leaving "Powered by {name}" in English. It's a heuristic report
// for review, not a hard gate (parity/placeholder/tag are enforced by the test).
// Brand names, code, env-vars, pure-placeholder values, and short tokens are
// excluded to keep the signal high.
//
// Usage: node scripts/i18n-audit.mjs [locale]   (omit locale = all)

import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const dir = join(process.cwd(), "messages");
const TARGETS = [
  "zh", "es", "hi", "ar", "bn", "fr", "de", "ja", "pt", "ru", "tr", "it", "ko",
  "zh-Hant", "vi", "th", "id", "nl", "pl", "uk", "fa", "ur", "ms", "sw", "ta",
  "fil", "ro", "el", "he",
  "pa", "te", "mr", "cs", "hu", "sv", "da", "am", "km", "ne",
];

// Values that are legitimately identical across languages — don't flag these.
const ALLOW = [
  /^[\s\d\p{P}\p{S}]*$/u, // only punctuation/symbols/digits/space (e.g. "{label}: {value}")
  /^(Twinfolio|OpenRouter|Gemini|Google|Vercel|GitHub|LinkedIn|Email|File Search|Theme Studio|Admin Studio|Studio|Admin|Next\.js|shadcn|TypeScript|React|Ada Lovelace|Acme|Chat|Interview|Memory|English)$/,
];

function leaves(o, p = "", a = {}) {
  for (const [k, v] of Object.entries(o)) {
    const n = p ? `${p}.${k}` : k;
    if (v && typeof v === "object") leaves(v, n, a);
    else a[n] = v;
  }
  return a;
}

// Example-hint keys hold illustrative values (names, roles, tags) that are fine
// to leave in English — they're placeholders, not UI prose.
const SKIP_KEY = /placeholder|\.example/i;

// "English-looking": ≥2 alphabetic words and a space once ICU placeholders are
// stripped, and not in the allowlist.
function looksEnglish(s, key) {
  if (typeof s !== "string") return false;
  if (SKIP_KEY.test(key)) return false;
  const stripped = s.replace(/\{[^}]*\}/g, "").trim(); // drop ICU placeholders
  if (!stripped) return false; // value was only placeholders (e.g. "{label}: {value}")
  if (ALLOW.some((re) => re.test(s.trim()))) return false;
  const words = stripped.match(/[A-Za-z]{2,}/g) ?? [];
  return words.length >= 2 && /\s/.test(stripped);
}

const en = leaves(JSON.parse(readFileSync(join(dir, "en.json"), "utf8")));
const only = process.argv[2];
const locales = only ? [only] : TARGETS;

let total = 0;
for (const loc of locales) {
  const p = join(dir, `${loc}.json`);
  if (!existsSync(p)) {
    console.log(`${loc}: MISSING FILE`);
    continue;
  }
  const L = leaves(JSON.parse(readFileSync(p, "utf8")));
  const suspect = Object.keys(en).filter(
    (k) => typeof en[k] === "string" && L[k] === en[k] && looksEnglish(en[k], k),
  );
  total += suspect.length;
  if (suspect.length) {
    console.log(`\n${loc}: ${suspect.length} possibly-untranslated`);
    for (const k of suspect.slice(0, 12)) console.log(`  ${k}  =  ${JSON.stringify(en[k]).slice(0, 64)}`);
  } else {
    console.log(`${loc}: ✓ clean`);
  }
}
console.log(`\nTOTAL flagged: ${total}`);
