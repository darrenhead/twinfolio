import { describe, expect, it } from "vitest";

import {
  INTERVIEW_LANGUAGES,
  isValidLanguageCode,
  languageNameForCode,
} from "@/lib/interview/languages";

describe("languageNameForCode", () => {
  it("maps known codes to their display name", () => {
    expect(languageNameForCode("ja-JP")).toBe("Japanese (日本語)");
    expect(languageNameForCode("es-ES")).toBe("Spanish (Español)");
    expect(languageNameForCode("")).toBe("English");
  });

  it("returns '' for unknown codes", () => {
    expect(languageNameForCode("zz-ZZ")).toBe("");
    expect(languageNameForCode("klingon")).toBe("");
  });
});

describe("isValidLanguageCode", () => {
  it("accepts BCP-47-ish codes", () => {
    expect(isValidLanguageCode("en")).toBe(true);
    expect(isValidLanguageCode("ja-JP")).toBe(true);
    expect(isValidLanguageCode("cmn-CN")).toBe(true);
    expect(isValidLanguageCode("pt-BR")).toBe(true);
  });

  it("rejects empty, malformed, and traversal-looking input", () => {
    expect(isValidLanguageCode("")).toBe(false);
    expect(isValidLanguageCode("../etc")).toBe(false);
    expect(isValidLanguageCode("en_US")).toBe(false);
    expect(isValidLanguageCode("toolonglang")).toBe(false);
    expect(isValidLanguageCode("../../secret.md")).toBe(false);
  });
});

describe("INTERVIEW_LANGUAGES", () => {
  it("leads with English and has unique codes", () => {
    expect(INTERVIEW_LANGUAGES[0]).toMatchObject({ code: "", name: "English" });
    const codes = INTERVIEW_LANGUAGES.map((l) => l.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("uses a valid BCP-47-ish code for every non-English entry", () => {
    for (const l of INTERVIEW_LANGUAGES) {
      if (l.code === "") continue;
      expect(isValidLanguageCode(l.code), `${l.label} (${l.code})`).toBe(true);
    }
  });
});
