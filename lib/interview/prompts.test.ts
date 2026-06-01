import { describe, expect, it } from "vitest";

import {
  buildDistillSystemPrompt,
  buildInterviewerPrompt,
  transcriptToText,
} from "@/lib/interview/prompts";
import type { TranscriptEntry } from "@/lib/interview/types";

describe("buildDistillSystemPrompt", () => {
  it("carries the strict preserve-as-spoken directive", () => {
    const p = buildDistillSystemPrompt();
    expect(p).toMatch(/LANGUAGE & VOICE/);
    expect(p).toMatch(/never translate/i);
    expect(p).toMatch(/EXACT language/i);
  });

  it("names no specific language by default (language-agnostic)", () => {
    const p = buildDistillSystemPrompt();
    expect(p).not.toMatch(/Japanese|Spanish|Español|French|Français|Korean|Mandarin/);
  });

  it("adds a known interview language only as a reference hint", () => {
    const p = buildDistillSystemPrompt({ languageName: "Japanese (日本語)" });
    expect(p).toContain("Japanese (日本語)");
    expect(p).toMatch(/conducted primarily in/i);
    // the strict preserve rule must still apply
    expect(p).toMatch(/never translate/i);
  });
});

describe("buildInterviewerPrompt", () => {
  it("adds a LANGUAGE block when a language is given", () => {
    const p = buildInterviewerPrompt({ spoken: true, languageName: "Japanese (日本語)" });
    expect(p).toMatch(/Conduct the ENTIRE interview in Japanese \(日本語\)/);
  });

  it("omits the LANGUAGE block when no language is given", () => {
    const p = buildInterviewerPrompt({ spoken: true });
    expect(p).not.toMatch(/Conduct the ENTIRE interview in/);
  });

  it("tightens guidance for spoken vs typed mode", () => {
    const spoken = buildInterviewerPrompt({ spoken: true });
    const typed = buildInterviewerPrompt({ spoken: false });
    expect(spoken).toMatch(/SPEAKING out loud/);
    expect(typed).not.toMatch(/SPEAKING out loud/);
  });
});

describe("transcriptToText", () => {
  it("labels roles and drops empty turns", () => {
    const transcript: TranscriptEntry[] = [
      { role: "twin", text: "What are you proud of?", at: 0 },
      { role: "you", text: "The trust I built.", at: 1 },
      { role: "you", text: "   ", at: 2 },
    ];
    expect(transcriptToText(transcript)).toBe(
      "Interviewer: What are you proud of?\n\nYou: The trust I built.",
    );
  });
});
