import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { locales, localeMeta, defaultLocale } from "@/lib/i18n/config";

// Enforces 100% locale coverage: every configured locale ships a complete,
// structurally-faithful translation of messages/en.json. This is the guard that
// keeps the UI fully localized as strings + languages are added over time.

const dir = join(process.cwd(), "messages");

function load(loc: string): Record<string, unknown> {
  return JSON.parse(readFileSync(join(dir, `${loc}.json`), "utf8"));
}

/** Flatten to dot-path → value, recursing through nested objects. */
function leaves(obj: Record<string, unknown>, prefix = "", acc: Record<string, unknown> = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) leaves(v as Record<string, unknown>, path, acc);
    else acc[path] = v;
  }
  return acc;
}

/** Real ICU argument names: {name} or {count, plural …} — not plural sub-messages. */
function icuArgs(s: string): string[] {
  const out = new Set<string>();
  const re = /\{(\w+)\s*[},]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) out.add(m[1]!);
  return [...out].sort();
}

function tags(s: string): string[] {
  return [...new Set(s.match(/<\/?[a-zA-Z0-9_]+>/g) ?? [])].sort();
}

const enLeaves = leaves(load(defaultLocale));
const enKeys = Object.keys(enLeaves);
const targets = locales.filter((l) => l !== defaultLocale);

describe("i18n coverage", () => {
  it("the source catalog has keys", () => {
    expect(enKeys.length).toBeGreaterThan(100);
  });

  it("every configured locale has a messages file", () => {
    for (const loc of locales) {
      expect(existsSync(join(dir, `${loc}.json`)), `messages/${loc}.json missing`).toBe(true);
    }
  });

  it("localeMeta is complete (native + english names, valid country code or globe)", () => {
    for (const loc of locales) {
      const m = localeMeta[loc];
      expect(m, `localeMeta[${loc}]`).toBeTruthy();
      expect(m.native.trim().length, `${loc} native`).toBeGreaterThan(0);
      expect(m.english.trim().length, `${loc} english`).toBeGreaterThan(0);
      if (m.country !== undefined) {
        expect(m.country, `${loc} country (ISO 3166-1 alpha-2 lowercase)`).toMatch(/^[a-z]{2}$/);
      }
    }
  });

  describe.each(targets)("%s", (loc) => {
    it("has full key parity with en (no missing, no extra keys)", () => {
      const L = leaves(load(loc));
      const missing = enKeys.filter((k) => !(k in L));
      const extra = Object.keys(L).filter((k) => !(k in enLeaves));
      expect(missing, `${loc} missing keys`).toEqual([]);
      expect(extra, `${loc} extra keys`).toEqual([]);
    });

    it("has no empty string values", () => {
      const L = leaves(load(loc));
      const empty = enKeys.filter((k) => typeof L[k] === "string" && (L[k] as string).trim() === "");
      expect(empty, `${loc} empty values`).toEqual([]);
    });

    it("preserves ICU placeholders + rich-text tags", () => {
      const L = leaves(load(loc));
      const bad: string[] = [];
      for (const k of enKeys) {
        const e = enLeaves[k];
        const v = L[k];
        if (typeof e !== "string" || typeof v !== "string") continue;
        // Plural/select sub-message words legitimately differ between languages.
        if (/,\s*(plural|select)\s*,/.test(e)) continue;
        if (JSON.stringify(icuArgs(e)) !== JSON.stringify(icuArgs(v))) bad.push(`ARG ${k}`);
        else if (JSON.stringify(tags(e)) !== JSON.stringify(tags(v))) bad.push(`TAG ${k}`);
      }
      expect(bad, `${loc} placeholder/tag drift`).toEqual([]);
    });
  });
});
