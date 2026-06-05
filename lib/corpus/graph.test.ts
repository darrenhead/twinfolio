import { describe, expect, it } from "vitest";

import { buildCorpusGraph, extractHeadings, prettyDocLabel } from "./graph";

describe("extractHeadings", () => {
  it("pulls H2/H3 titles, skips H1 and fenced code", () => {
    const md = [
      "# Title (h1, ignored)",
      "## Background",
      "some text",
      "### Skills",
      "```",
      "## NotAHeading (in code fence)",
      "```",
      "## Philosophy",
    ].join("\n");
    expect(extractHeadings(md)).toEqual(["Skills", "Philosophy"]); // Background is stoplisted
  });

  it("drops generic/stoplisted and over-long headings, de-dupes within a doc", () => {
    const md = ["## Overview", "## Skills", "## Skills", "## " + "x".repeat(80)].join("\n");
    expect(extractHeadings(md)).toEqual(["Skills"]);
  });

  it("strips inline markdown from heading text", () => {
    expect(extractHeadings("## My **bold** `code` topic")).toEqual(["My bold code topic"]);
  });
});

describe("prettyDocLabel", () => {
  it("drops extension + project- prefix and de-kebabs", () => {
    expect(prettyDocLabel("project-evals.md")).toBe("Evals");
    expect(prettyDocLabel("my-notes.txt")).toBe("My notes");
    expect(prettyDocLabel("profile.md")).toBe("Profile");
  });
});

describe("buildCorpusGraph", () => {
  const base = {
    ownerName: "Ada",
    docs: [
      { name: "profile.md", ext: ".md", text: "## Skills\n## Philosophy" },
      { name: "project-evals.md", ext: ".md", text: "## Skills\n## Outcomes" },
      { name: "resume.pdf", ext: ".pdf", text: null },
    ],
    projects: [{ slug: "evals", name: "Evals", tags: ["LLM", "UX"], status: "live" }],
  };

  it("centres on the owner and links documents", () => {
    const g = buildCorpusGraph(base);
    const self = g.nodes.find((n) => n.kind === "self");
    expect(self?.label).toBe("Ada");
    const docIds = g.nodes.filter((n) => n.kind === "document").map((n) => n.id);
    expect(docIds).toContain("doc:profile.md");
    expect(docIds).toContain("doc:resume.pdf");
    // every doc links to self
    for (const id of docIds) {
      expect(g.edges.some((e) => key(e) === edgeKey("self", id))).toBe(true);
    }
  });

  it("merges identical headings across docs into one shared topic node", () => {
    const g = buildCorpusGraph(base);
    const skills = g.nodes.filter((n) => n.kind === "topic" && n.label === "Skills");
    expect(skills).toHaveLength(1);
    // shared topic connects both docs
    const topicId = skills[0].id;
    expect(g.edges.some((e) => key(e) === edgeKey("doc:profile.md", topicId))).toBe(true);
    expect(g.edges.some((e) => key(e) === edgeKey("doc:project-evals.md", topicId))).toBe(true);
  });

  it("links a project to its case-study doc, the owner, and its tags", () => {
    const g = buildCorpusGraph(base);
    const proj = g.nodes.find((n) => n.kind === "project");
    expect(proj?.id).toBe("project:evals");
    expect(proj?.href).toBe("/admin/knowledge/project-evals.md");
    expect(g.edges.some((e) => key(e) === edgeKey("self", "project:evals"))).toBe(true);
    expect(g.edges.some((e) => key(e) === edgeKey("project:evals", "doc:project-evals.md"))).toBe(true);
    const tagIds = g.nodes.filter((n) => n.kind === "tag").map((n) => n.id);
    expect(tagIds).toContain("tag:llm");
    expect(tagIds).toContain("tag:ux");
  });

  it("is deterministic", () => {
    expect(buildCorpusGraph(base)).toEqual(buildCorpusGraph(base));
  });
});

function key(e: { source: string; target: string }): string {
  return edgeKey(e.source, e.target);
}
function edgeKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}
