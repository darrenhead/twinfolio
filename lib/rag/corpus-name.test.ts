import { describe, expect, it } from "vitest";

import {
  DELETABLE_EXT,
  TEXT_EXT,
  isConventionFile,
  safeExistingName,
  safeNewName,
} from "@/lib/rag/corpus-name";

describe("safeExistingName", () => {
  it("accepts a plain allowed text filename", () => {
    expect(safeExistingName("about.md", TEXT_EXT)).toBe("about.md");
    expect(safeExistingName("notes.txt", TEXT_EXT)).toBe("notes.txt");
    expect(safeExistingName("page.mdx", TEXT_EXT)).toBe("page.mdx");
  });

  it("strips path traversal down to a bare basename", () => {
    expect(safeExistingName("../../etc/passwd.md", TEXT_EXT)).toBe("passwd.md");
    expect(safeExistingName("/abs/secret.md", TEXT_EXT)).toBe("secret.md");
    expect(safeExistingName("nested/dir/file.md", TEXT_EXT)).toBe("file.md");
  });

  it("rejects dotfiles", () => {
    expect(safeExistingName(".env.md", TEXT_EXT)).toBeNull();
    expect(safeExistingName(".hidden", TEXT_EXT)).toBeNull();
  });

  it("rejects disallowed / missing extensions", () => {
    expect(safeExistingName("malware.exe", TEXT_EXT)).toBeNull();
    expect(safeExistingName("noext", TEXT_EXT)).toBeNull();
    expect(safeExistingName("doc.pdf", TEXT_EXT)).toBeNull();
  });

  it("allows PDFs only via the deletable set", () => {
    expect(safeExistingName("doc.pdf", DELETABLE_EXT)).toBe("doc.pdf");
    expect(safeExistingName("doc.pdf", TEXT_EXT)).toBeNull();
  });

  it("accepts images + Office docs via the broadened deletable set", () => {
    // DELETABLE_EXT widened to the full corpus set, so images/docs are openable +
    // deletable in the admin — not just text + PDF.
    expect(safeExistingName("photo.png", DELETABLE_EXT)).toBe("photo.png");
    expect(safeExistingName("shot.jpeg", DELETABLE_EXT)).toBe("shot.jpeg");
    expect(safeExistingName("deck.pptx", DELETABLE_EXT)).toBe("deck.pptx");
    expect(safeExistingName("data.csv", DELETABLE_EXT)).toBe("data.csv");
    // …but they're still NOT text-editable (the text-only set rejects them).
    expect(safeExistingName("photo.png", TEXT_EXT)).toBeNull();
  });

  it("rejects empty / non-string input", () => {
    expect(safeExistingName("", TEXT_EXT)).toBeNull();
    expect(safeExistingName(undefined, TEXT_EXT)).toBeNull();
    expect(safeExistingName(null, TEXT_EXT)).toBeNull();
    expect(safeExistingName(123, TEXT_EXT)).toBeNull();
  });
});

describe("safeNewName", () => {
  it("keeps a valid text filename as-is", () => {
    expect(safeNewName("notes.md")).toBe("notes.md");
    expect(safeNewName("my-file.txt")).toBe("my-file.txt");
  });

  it("coerces a missing extension to .md", () => {
    expect(safeNewName("notes")).toBe("notes.md");
    expect(safeNewName("My Notes")).toBe("My-Notes.md");
  });

  it("strips traversal and unsafe characters", () => {
    expect(safeNewName("../../etc/passwd")).toBe("passwd.md");
    expect(safeNewName("a/b/c.md")).toBe("c.md");
    expect(safeNewName("we!rd  na@me.md")).toBe("we-rd-na-me.md");
  });

  it("rejects an explicit non-text extension", () => {
    expect(safeNewName("doc.pdf")).toBeNull();
    expect(safeNewName("evil.exe")).toBeNull();
  });

  it("rejects input that sanitizes to nothing", () => {
    expect(safeNewName("")).toBeNull();
    expect(safeNewName("   ")).toBeNull();
    expect(safeNewName("...")).toBeNull();
    expect(safeNewName(undefined)).toBeNull();
  });
});

describe("isConventionFile", () => {
  it("flags profile.md case-insensitively", () => {
    expect(isConventionFile("profile.md")).toBe(true);
    expect(isConventionFile("PROFILE.MD")).toBe(true);
  });

  it("flags project README + upload docs", () => {
    expect(isConventionFile("project-pico.md")).toBe(true);
    expect(isConventionFile("project-pico-notes.md")).toBe(true);
    expect(isConventionFile("Project-Pico.md")).toBe(true);
  });

  it("ignores ordinary corpus docs", () => {
    expect(isConventionFile("about.md")).toBe(false);
    expect(isConventionFile("my-projects.md")).toBe(false);
    expect(isConventionFile("your-story.md")).toBe(false);
  });

  it("can't be tricked by a traversal prefix", () => {
    expect(isConventionFile("../profile.md")).toBe(true);
    expect(isConventionFile("nested/dir/project-x.md")).toBe(true);
  });

  it("handles empty / non-string input", () => {
    expect(isConventionFile("")).toBe(false);
    expect(isConventionFile(undefined)).toBe(false);
    expect(isConventionFile(null)).toBe(false);
  });
});
