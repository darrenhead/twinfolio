import { describe, expect, it } from "vitest";

import {
  DELETABLE_EXT,
  TEXT_EXT,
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
