import { describe, expect, it } from "vitest";

import {
  defaultLocale,
  isLocale,
  localeEnglishName,
  locales,
  negotiateLocale,
} from "@/lib/i18n/config";

describe("isLocale", () => {
  it("accepts every configured locale", () => {
    for (const l of locales) expect(isLocale(l)).toBe(true);
  });

  it("rejects unknown / malformed values", () => {
    expect(isLocale("xx")).toBe(false);
    expect(isLocale("EN")).toBe(false); // case-sensitive
    expect(isLocale("")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
    expect(isLocale(null)).toBe(false);
    expect(isLocale(42)).toBe(false);
  });
});

describe("negotiateLocale", () => {
  it("falls back to the default when the header is empty/missing", () => {
    expect(negotiateLocale(null)).toBe(defaultLocale);
    expect(negotiateLocale(undefined)).toBe(defaultLocale);
    expect(negotiateLocale("")).toBe(defaultLocale);
  });

  it("matches an exact supported tag", () => {
    expect(negotiateLocale("fr")).toBe("fr");
    expect(negotiateLocale("ja")).toBe("ja");
  });

  it("matches on the primary subtag (es-MX → es)", () => {
    expect(negotiateLocale("es-MX")).toBe("es");
    expect(negotiateLocale("pt-BR")).toBe("pt");
    expect(negotiateLocale("zh-Hans-CN")).toBe("zh");
  });

  it("honors q-weighted ordering and skips unsupported tags", () => {
    // First supported match wins by list order; xx is unsupported, de is.
    expect(negotiateLocale("xx, de;q=0.9, en;q=0.8")).toBe("de");
  });

  it("is case-insensitive on the header", () => {
    expect(negotiateLocale("FR-fr")).toBe("fr");
  });

  it("falls back to default when nothing is supported", () => {
    // Amharic, Zulu, Yoruba — none in the supported set.
    expect(negotiateLocale("am, zu, yo")).toBe(defaultLocale);
  });
});

describe("localeEnglishName", () => {
  it("returns the English name for a known locale", () => {
    expect(localeEnglishName("es")).toBe("Spanish");
    expect(localeEnglishName("ja")).toBe("Japanese");
  });

  it("defaults to English for an unknown locale", () => {
    expect(localeEnglishName("xx")).toBe("English");
  });
});
