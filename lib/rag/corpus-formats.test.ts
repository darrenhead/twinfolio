import { describe, expect, it } from "vitest";

import {
  ACCEPT_RICH,
  ACCEPT_TEXT,
  extOf,
  isCorpusExt,
  isImageExt,
  isIndexable,
  isRichExt,
  isTextExt,
  mimeTypeForPath,
  uploadAccept,
} from "@/lib/rag/corpus-formats";

describe("extOf", () => {
  it("returns the lowercased extension incl. the dot", () => {
    expect(extOf("notes.md")).toBe(".md");
    expect(extOf("PHOTO.PNG")).toBe(".png");
    expect(extOf("Report.PDF")).toBe(".pdf");
  });

  it("uses the LAST dot for multi-dotted names", () => {
    expect(extOf("archive.tar.gz")).toBe(".gz");
    expect(extOf("my.notes.md")).toBe(".md");
  });

  it("returns '' when there is no extension", () => {
    expect(extOf("README")).toBe("");
    expect(extOf("")).toBe("");
  });
});

describe("extension classifiers", () => {
  it("isTextExt: only md/mdx/txt", () => {
    expect(isTextExt("a.md")).toBe(true);
    expect(isTextExt("a.mdx")).toBe(true);
    expect(isTextExt("a.txt")).toBe(true);
    expect(isTextExt("a.MD")).toBe(true); // case-insensitive
    expect(isTextExt("a.pdf")).toBe(false);
    expect(isTextExt("a.png")).toBe(false);
    expect(isTextExt("noext")).toBe(false);
  });

  it("isImageExt: only png/jpg/jpeg", () => {
    expect(isImageExt("a.png")).toBe(true);
    expect(isImageExt("a.jpg")).toBe(true);
    expect(isImageExt("a.jpeg")).toBe(true);
    expect(isImageExt("a.JPG")).toBe(true);
    expect(isImageExt("a.gif")).toBe(false); // not supported
    expect(isImageExt("a.md")).toBe(false);
  });

  it("isRichExt: docs + images, never plain text", () => {
    expect(isRichExt("a.pdf")).toBe(true);
    expect(isRichExt("a.docx")).toBe(true);
    expect(isRichExt("a.png")).toBe(true);
    expect(isRichExt("a.md")).toBe(false);
    expect(isRichExt("a.txt")).toBe(false);
  });

  it("isCorpusExt: any accepted format, nothing else", () => {
    for (const name of ["a.md", "a.txt", "a.pdf", "a.docx", "a.csv", "a.json", "a.png", "a.jpeg"]) {
      expect(isCorpusExt(name)).toBe(true);
    }
    expect(isCorpusExt("malware.exe")).toBe(false);
    expect(isCorpusExt("a.gif")).toBe(false);
    expect(isCorpusExt("noext")).toBe(false);
  });
});

describe("isIndexable — what actually grounds, per backend", () => {
  it("File Search indexes every supported format", () => {
    expect(isIndexable("a.md", "filesearch")).toBe(true);
    expect(isIndexable("a.pdf", "filesearch")).toBe(true);
    expect(isIndexable("a.docx", "filesearch")).toBe(true);
    expect(isIndexable("a.png", "filesearch")).toBe(true);
  });

  it("File Search still rejects unsupported formats", () => {
    expect(isIndexable("malware.exe", "filesearch")).toBe(false);
    expect(isIndexable("a.gif", "filesearch")).toBe(false);
  });

  it("Local indexes text, images + PDFs (via unpdf), but NOT Office/HTML/CSV docs", () => {
    expect(isIndexable("a.md", "local")).toBe(true);
    expect(isIndexable("a.txt", "local")).toBe(true);
    expect(isIndexable("a.png", "local")).toBe(true);
    expect(isIndexable("a.jpeg", "local")).toBe(true);
    // PDFs are text-extracted via unpdf and embedded through OpenRouter — no
    // Gemini key needed, so they ground on the local backend too.
    expect(isIndexable("resume.pdf", "local")).toBe(true);
    // Office docs / HTML / CSV are still File-Search-only (no local extractor).
    expect(isIndexable("deck.pptx", "local")).toBe(false);
    expect(isIndexable("data.csv", "local")).toBe(false);
    expect(isIndexable("page.html", "local")).toBe(false);
  });

  it("None indexes nothing (retrieval off)", () => {
    expect(isIndexable("a.md", "none")).toBe(false);
    expect(isIndexable("a.png", "none")).toBe(false);
    expect(isIndexable("a.pdf", "none")).toBe(false);
  });
});

describe("uploadAccept — picker gating by filesystem-writability", () => {
  it("offers every format when the filesystem is writable (dev)", () => {
    const u = uploadAccept(true);
    expect(u.accept).toBe(ACCEPT_RICH);
    expect(u.accept).toContain(".pdf");
    expect(u.accept).toContain(".png");
    expect(u.hint).toBe("docs · PDF · images");
  });

  it("falls back to text-only when the corpus isn't FS-writable (prod Blob)", () => {
    const u = uploadAccept(false);
    expect(u.accept).toBe(ACCEPT_TEXT);
    expect(u.accept).not.toContain(".pdf");
    expect(u.accept).not.toContain(".png");
    expect(u.hint).toBe(".md .txt");
  });
});

describe("mimeTypeForPath", () => {
  it("maps each known extension to its MIME type", () => {
    expect(mimeTypeForPath("a.md")).toBe("text/markdown");
    expect(mimeTypeForPath("a.mdx")).toBe("text/markdown");
    expect(mimeTypeForPath("a.markdown")).toBe("text/markdown");
    expect(mimeTypeForPath("a.pdf")).toBe("application/pdf");
    expect(mimeTypeForPath("a.html")).toBe("text/html");
    expect(mimeTypeForPath("a.htm")).toBe("text/html");
    expect(mimeTypeForPath("a.csv")).toBe("text/csv");
    expect(mimeTypeForPath("a.json")).toBe("application/json");
    expect(mimeTypeForPath("a.docx")).toBe(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
    expect(mimeTypeForPath("a.pptx")).toBe(
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    );
    expect(mimeTypeForPath("a.xlsx")).toBe(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    expect(mimeTypeForPath("a.png")).toBe("image/png");
    expect(mimeTypeForPath("a.jpg")).toBe("image/jpeg");
    expect(mimeTypeForPath("a.jpeg")).toBe("image/jpeg");
    expect(mimeTypeForPath("a.txt")).toBe("text/plain");
  });

  it("is case-insensitive", () => {
    expect(mimeTypeForPath("PHOTO.PNG")).toBe("image/png");
    expect(mimeTypeForPath("Doc.PDF")).toBe("application/pdf");
  });

  it("defaults unknown/extensionless names to text/plain (never throws)", () => {
    expect(mimeTypeForPath("mystery.xyz")).toBe("text/plain");
    expect(mimeTypeForPath("noext")).toBe("text/plain");
  });
});
