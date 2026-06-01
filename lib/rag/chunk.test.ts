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
});
