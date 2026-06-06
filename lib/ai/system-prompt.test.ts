import { describe, expect, it } from "vitest";

import { buildSystemPrompt, formatContextBlock } from "@/lib/ai/system-prompt";
import type { Project, RagChunk } from "@/lib/types";

function makeChunk(overrides: Partial<RagChunk> = {}): RagChunk {
  return { id: "c1", sourceName: "profile.md", content: "Built X.", similarity: 0.9, ...overrides };
}

describe("formatContextBlock", () => {
  it("returns the no-context sentinel for an empty chunk list", () => {
    expect(formatContextBlock([])).toMatch(/no relevant context/i);
  });

  it("numbers chunks from 1 and includes the source, joined by a separator", () => {
    const out = formatContextBlock([
      makeChunk({ sourceName: "a.md", content: "First." }),
      makeChunk({ sourceName: "b.md", content: "Second." }),
    ]);
    expect(out).toContain("[1] [source: a.md]");
    expect(out).toContain("First.");
    expect(out).toContain("[2] [source: b.md]");
    expect(out).toContain("Second.");
    expect(out).toContain("\n---\n");
  });

  it("falls back to 'unknown' for a missing source name and trims content", () => {
    const out = formatContextBlock([makeChunk({ sourceName: null, content: "  padded  " })]);
    expect(out).toContain("[source: unknown]");
    expect(out).toContain("padded");
    expect(out).not.toContain("  padded  ");
  });
});

describe("buildSystemPrompt — cite (show-sources) option", () => {
  const ctx = formatContextBlock([makeChunk()]);

  it("instructs [N] citation markers by default", () => {
    expect(buildSystemPrompt(ctx)).toContain("append its marker");
  });

  it("instructs markers when cite is explicitly true", () => {
    expect(buildSystemPrompt(ctx, undefined, { cite: true })).toContain("append its marker");
  });

  it("suppresses markers when cite is false (sources hidden for privacy)", () => {
    const p = buildSystemPrompt(ctx, undefined, { cite: false });
    expect(p).not.toContain("append its marker");
    expect(p).toContain("do NOT add any citation markers");
  });

  it("embeds the formatted CONTEXT block + grounding rules", () => {
    const p = buildSystemPrompt(ctx);
    expect(p).toContain("CONTEXT");
    expect(p).toContain("GROUNDING RULES");
    expect(p).toContain(ctx);
  });

  it("adds a PROJECT FOCUS block only when a project is passed", () => {
    const project = { slug: "pico", name: "Pico", description: "A bet tool", tags: [] } as Project;
    expect(buildSystemPrompt(ctx, project)).toContain("PROJECT FOCUS");
    expect(buildSystemPrompt(ctx)).not.toContain("PROJECT FOCUS");
  });

  it("switches the fallback guidance based on whether context was retrieved", () => {
    expect(buildSystemPrompt(formatContextBlock([makeChunk()]))).toContain(
      "If the CONTEXT does not cover",
    );
    expect(buildSystemPrompt(formatContextBlock([]))).toContain("No context was retrieved this turn");
  });
});
