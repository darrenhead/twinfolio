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

  it("orders sources deterministically: site, casestudy, techstack, readme, repo", () => {
    const project: Project = {
      ...base,
      tags: ["Next.js", "Stripe"],
      links: { live: "https://denpyo.com/en", repo: "https://github.com/me/denpyo" },
      caseStudy: { problem: "p", approach: "a", outcome: "o" },
    };
    expect(deriveSources(project, true).map((s) => s.id)).toEqual([
      "site",
      "casestudy",
      "techstack",
      "readme",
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
