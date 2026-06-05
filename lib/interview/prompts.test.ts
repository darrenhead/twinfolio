import { describe, expect, it } from "vitest";

import {
  buildDistillSystemPrompt,
  buildInterviewerPrompt,
  buildProfileMergeSystemPrompt,
  buildProfileSuggestSystemPrompt,
  buildRoutingSystemPrompt,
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

describe("buildProfileMergeSystemPrompt", () => {
  it("reconciles into one canonical profile with newer-wins on conflict", () => {
    const p = buildProfileMergeSystemPrompt();
    expect(p).toMatch(/canonical/i);
    expect(p).toMatch(/NEW NOTES win/);
    expect(p).toMatch(/REPLACE the outdated claim/i);
    // single source of truth → one H1, never translate across languages
    expect(p).toMatch(/single `#` H1/);
    expect(p).toMatch(/never translate/i);
  });

  it("adds the language reference hint when given", () => {
    const p = buildProfileMergeSystemPrompt({ languageName: "Japanese (日本語)" });
    expect(p).toContain("Japanese (日本語)");
  });
});

describe("buildRoutingSystemPrompt", () => {
  it("lists projects and asks for a JSON destination, biased to profile", () => {
    const p = buildRoutingSystemPrompt([{ slug: "twinfolio", name: "Twinfolio" }]);
    expect(p).toContain("Twinfolio");
    expect(p).toContain("slug: twinfolio");
    expect(p).toMatch(/"kind":"profile"/);
    expect(p).toMatch(/"kind":"project"/);
    expect(p).toMatch(/"kind":"new-project"/);
    expect(p).toMatch(/Bias toward "profile"/);
  });

  it("handles an empty project list", () => {
    expect(buildRoutingSystemPrompt([])).toContain("(none yet)");
  });
});

describe("buildProfileMergeSystemPrompt with a docLabel", () => {
  it("frames the merge around the named doc instead of the profile", () => {
    const p = buildProfileMergeSystemPrompt({ docLabel: "Twinfolio" });
    expect(p).toContain("Twinfolio");
    // newer-wins reconciliation still holds for a topic doc
    expect(p).toMatch(/NEW NOTES win/);
  });
});

describe("buildProfileSuggestSystemPrompt", () => {
  it("shows current values, stays conservative, and asks for changed-fields JSON", () => {
    const p = buildProfileSuggestSystemPrompt({
      role: "UX Engineer",
      shortBio: "I build things.",
    });
    expect(p).toContain("UX Engineer");
    expect(p).toContain("I build things.");
    expect(p).toMatch(/conservative/i);
    expect(p).toMatch(/Never invent/i);
    expect(p).toMatch(/\{"role"/);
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
