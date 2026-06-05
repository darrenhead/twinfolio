import { describe, expect, it } from "vitest";

import { deriveSources, prettyHost } from "./sources";
import type { Project } from "@/lib/types";

const base: Project = { slug: "p", name: "P", description: "d", tags: [] };

describe("deriveSources", () => {
  it("yields nothing for a name-only project", () => {
    expect(deriveSources(base, false)).toEqual([]);
  });

  it("derives only the sources a project actually has", () => {
    const ids = deriveSources({ ...base, tags: ["Next.js"] }, false).map((s) => s.id);
    expect(ids).toEqual(["techstack"]);
  });

  it("orders sources deterministically: site, casestudy, techstack, readme, files, repo", () => {
    const project: Project = {
      ...base,
      tags: ["Next.js", "Stripe"],
      links: { live: "https://denpyo.com/en", repo: "https://github.com/me/denpyo" },
      caseStudy: { problem: "p", approach: "a", outcome: "o" },
    };
    expect(
      deriveSources(project, true, [{ name: "project-p-notes.md", text: null }]).map((s) => s.id),
    ).toEqual([
      "site",
      "casestudy",
      "techstack",
      "readme",
      "file-project-p-notes.md",
      "repo",
    ]);
  });

  it("includes README only when the corpus doc exists", () => {
    expect(deriveSources({ ...base, tags: ["x"] }, true).some((s) => s.id === "readme")).toBe(true);
    expect(deriveSources({ ...base, tags: ["x"] }, false).some((s) => s.id === "readme")).toBe(false);
  });

  it("counts technologies in the tech-stack subtitle", () => {
    expect(deriveSources({ ...base, tags: ["a"] }, false)[0]!.subtitle).toBe("1 technology");
    expect(deriveSources({ ...base, tags: ["a", "b"] }, false)[0]!.subtitle).toBe("2 technologies");
  });

  it("works with no file list (backward compat) — defaults to none", () => {
    // Old two-arg call sites must keep working.
    expect(deriveSources(base, false)).toEqual([]);
    expect(deriveSources({ ...base, tags: ["x"] }, false).some((s) => s.kind === "file")).toBe(false);
  });

  it("derives a file-kind source per uploaded project file, after the readme", () => {
    const out = deriveSources(base, true, [
      { name: "project-p-notes.md", text: "# Notes\n\nhello" },
      { name: "project-p-research-log.md", text: null },
    ]);
    const files = out.filter((s) => s.kind === "file");
    expect(files).toHaveLength(2);
    // Ordered immediately after the readme.
    expect(out.map((s) => s.kind)).toEqual(["readme", "file", "file"]);
    // id is `file-<basename>`; title is a readable form; subtitle is the filename;
    // the file's text flows through for the preview sheet.
    expect(files[0]).toMatchObject({
      id: "file-project-p-notes.md",
      title: "notes",
      subtitle: "project-p-notes.md",
      kind: "file",
      text: "# Notes\n\nhello",
    });
    expect(files[1]!.title).toBe("research log");
    expect(files[1]!.text).toBeUndefined(); // null text → omitted
  });

  it("falls back to the raw name for a file title without the project prefix", () => {
    const out = deriveSources(base, false, [{ name: "stray.md", text: null }]);
    expect(out[0]).toMatchObject({ id: "file-stray.md", title: "stray", kind: "file" });
  });
});

describe("prettyHost", () => {
  it("strips protocol, www, and trailing slash", () => {
    expect(prettyHost("https://www.denpyo.com/en/")).toBe("denpyo.com/en");
    expect(prettyHost("https://github.com/me/repo")).toBe("github.com/me/repo");
  });

  it("returns the input unchanged when it isn't a URL", () => {
    expect(prettyHost("not a url")).toBe("not a url");
  });
});
