import { describe, expect, it } from "vitest";

import { buildGlossary, normalizeProperNouns } from "./glossary";

describe("buildGlossary", () => {
  it("collects canonical terms from owner, project names, slugs, tags, and corpus", () => {
    const g = buildGlossary({
      ownerName: "Lena Hoffmann",
      projects: [{ name: "Autousers", slug: "autousers", tags: ["GenUX"] }],
      corpus: "I use OpenRouter every day.",
    });
    expect(g).toContain("Autousers");
    expect(g).toContain("OpenRouter");
    expect(g).toContain("GenUX");
    expect(g).toContain("Lena Hoffmann");
  });

  it("drops short and generic terms", () => {
    const g = buildGlossary({
      ownerName: "",
      projects: [{ name: "AI", slug: "ai", tags: ["design", "the"] }],
      corpus: "",
    });
    expect(g).not.toContain("AI"); // key "ai" too short
    expect(g).not.toContain("design"); // stopword
    expect(g).not.toContain("the");
  });

  it("uses the project NAME as the canonical (not a lowercase de-slug)", () => {
    const g = buildGlossary({
      ownerName: "",
      projects: [{ name: "Autousers", slug: "auto-users", tags: [] }],
      corpus: "",
    });
    expect(g.filter((t) => t.toLowerCase().replace(/\W/g, "") === "autousers")).toEqual(["Autousers"]);
  });
});

describe("normalizeProperNouns", () => {
  const terms = ["Autousers"];

  it("fixes a wrongly-split coined name", () => {
    expect(normalizeProperNouns("We built Auto Users last year.", terms)).toBe(
      "We built Autousers last year.",
    );
  });

  it("recases case variants", () => {
    expect(normalizeProperNouns("autousers and AUTOUSERS", terms)).toBe("Autousers and Autousers");
  });

  it("handles a hyphen variant", () => {
    expect(normalizeProperNouns("the auto-users tool", terms)).toBe("the Autousers tool");
  });

  it("snaps to the owner's chosen multi-word spelling", () => {
    expect(normalizeProperNouns("predictive mind theory", ["Predictive Mind"])).toBe(
      "Predictive Mind theory",
    );
  });

  it("finds an inner term inside a longer run (no greedy-outer bug)", () => {
    expect(normalizeProperNouns("the Auto Users platform", terms)).toBe("the Autousers platform");
  });

  it("leaves unrelated prose untouched", () => {
    const prose = "I think a lot about how the mind builds models of the world.";
    expect(normalizeProperNouns(prose, terms)).toBe(prose);
  });

  it("does not mangle short or common words", () => {
    const g = buildGlossary({ ownerName: "", projects: [{ name: "X", slug: "x", tags: ["AI"] }], corpus: "" });
    expect(normalizeProperNouns("I work on AI systems and go fast.", g)).toBe(
      "I work on AI systems and go fast.",
    );
  });

  it("does not merge across punctuation or newlines", () => {
    expect(normalizeProperNouns("Auto. Users", terms)).toBe("Auto. Users");
    expect(normalizeProperNouns("Auto\nUsers", terms)).toBe("Auto\nUsers");
  });
});
