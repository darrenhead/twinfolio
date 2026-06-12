import { describe, expect, it } from "vitest";

import { chunkDocument } from "@/lib/rag/chunk";

describe("chunkDocument", () => {
  it("returns [] for empty / whitespace-only input", () => {
    expect(chunkDocument("", "a.md")).toEqual([]);
    expect(chunkDocument("   \n\n  ", "a.md")).toEqual([]);
  });

  it("returns one chunk for short text, tagged with source + index 0", () => {
    const chunks = chunkDocument("# Title\n\nA short paragraph.", "about.md");
    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toMatchObject({ source: "about.md", index: 0 });
    expect(chunks[0].text).toContain("short paragraph");
  });

  it("splits a long document into multiple ordered chunks", () => {
    const para = "Lorem ipsum dolor sit amet consectetur. ".repeat(30); // ~1200 chars
    const doc = Array.from({ length: 8 }, (_, i) => `Para ${i}. ${para}`).join("\n\n");
    const chunks = chunkDocument(doc, "big.md");

    expect(chunks.length).toBeGreaterThan(1);
    chunks.forEach((c, i) => {
      expect(c.index).toBe(i); // contiguous, in order
      expect(c.source).toBe("big.md");
      expect(c.text.trim().length).toBeGreaterThan(0);
    });
  });

  it("preserves all source content across the chunk set", () => {
    const doc = "First paragraph here.\n\nSecond paragraph here.\n\nThird one.";
    const joined = chunkDocument(doc, "x.md")
      .map((c) => c.text)
      .join("\n\n");
    // Every distinctive token from the source survives somewhere in the chunks.
    for (const token of ["First", "Second", "Third"]) {
      expect(joined).toContain(token);
    }
  });

  // The embedding API rejects any input over 8192 tokens, so EVERY chunk must
  // stay bounded even when the source has no blank lines to split on. This is
  // exactly what PDF text extraction and single-newline-wrapped books produce
  // (regression: a 13-page patent PDF extracted to one giant "paragraph" and
  // the whole index build died on HTTP 400).
  const BOUND = 1400 + 160 + 2; // MAX_CHARS + OVERLAP_CHARS + separator

  it("bounds a single giant paragraph with sentence boundaries (PDF-extract shape)", () => {
    const doc = "The invention relates to electrical transmission. ".repeat(1000); // ~51K chars, no \n at all
    const chunks = chunkDocument(doc, "patent.pdf");
    expect(chunks.length).toBeGreaterThan(20);
    for (const c of chunks) expect(c.text.length).toBeLessThanOrEqual(BOUND);
    // Still readable pieces: cuts land on boundaries, not mid-word.
    expect(chunks[0].text.endsWith(".")).toBe(true);
  });

  it("bounds single-newline-wrapped text (Gutenberg book shape)", () => {
    const line = "Mr. Tesla then described the rotating field in detail and at length.";
    const doc = Array.from({ length: 400 }, () => line).join("\n"); // one \n-wrapped 28K-char block
    const chunks = chunkDocument(doc, "book.txt");
    expect(chunks.length).toBeGreaterThan(10);
    for (const c of chunks) expect(c.text.length).toBeLessThanOrEqual(BOUND);
  });

  it("bounds a pathological boundary-free run (hard cut, no crash)", () => {
    const doc = "x".repeat(20_000); // no newline, no period, no space
    const chunks = chunkDocument(doc, "blob.txt");
    expect(chunks.length).toBeGreaterThan(10);
    for (const c of chunks) expect(c.text.length).toBeLessThanOrEqual(BOUND);
    // Nothing lost: total content (minus overlap repeats) is preserved.
    const unique = chunks.map((c) => c.text.replace(/^x{0,160}/, "")).join("");
    expect(unique.length + chunks.length * 160).toBeGreaterThanOrEqual(20_000);
  });
});
