import type { Metadata } from "next";
import { HugeiconsIcon } from "@hugeicons/react";
import type { IconSvgElement } from "@hugeicons/react";
import {
  Rocket01Icon,
  AiBrain01Icon,
  PaintBoardIcon,
  CloudUploadIcon,
} from "@hugeicons/core-free-icons";

export const metadata: Metadata = {
  title: "Skills",
  description:
    "The Claude Code skills bundled with this template — slash commands that set up, feed, restyle, and ship your twin.",
};

type SkillEntry = {
  command: string;
  name: string;
  description: string;
  provenance: string;
  tags: readonly string[];
  icon: IconSvgElement;
};

/**
 * `/skills` — the Claude Code slash commands that ship with the template.
 * Static metadata, no runtime: each card pitches one command, where it fits in
 * the workflow, and a few tags. Same chrome vocabulary as `/projects` and
 * `/tools` — site tokens, font-heading title, a card grid.
 */
const skills: SkillEntry[] = [
  {
    command: "/setup-twin",
    name: "Setup Twin",
    description:
      "Walks you through making the template yours: persona, projects, social links, and keys — writing it all back to twinfolio.json.",
    provenance: "Run this first, right after cloning.",
    tags: ["onboarding", "config", "persona"],
    icon: Rocket01Icon,
  },
  {
    command: "/add-to-corpus",
    name: "Add to Corpus",
    description:
      "Turns a résumé, a blog post, or a brain-dump into clean corpus files under content/, then syncs them to the retrieval store.",
    provenance: "Feed the twin your real story so answers stay grounded.",
    tags: ["RAG", "content", "grounding"],
    icon: AiBrain01Icon,
  },
  {
    command: "/retheme",
    name: "Retheme",
    description:
      "Generates a fresh palette, typography, and radius from a single prompt, previews light and dark, and writes the tokens for you.",
    provenance: "Make the look unmistakably yours in one pass.",
    tags: ["theme", "design", "tokens"],
    icon: PaintBoardIcon,
  },
  {
    command: "/deploy",
    name: "Deploy",
    description:
      "Runs the pre-flight checks and ships the site to Vercel — environment variables, build, and a production URL at the end.",
    provenance: "Go live when the twin is ready.",
    tags: ["deploy", "Vercel", "ship"],
    icon: CloudUploadIcon,
  },
];

export default function SkillsPage() {
  return (
    <main className="relative mx-auto flex w-full max-w-5xl flex-1 flex-col gap-12 px-4 py-10 sm:px-6 sm:py-16">
      <header className="flex flex-col gap-4">
        <h1 className="font-heading text-4xl font-semibold tracking-tight sm:text-5xl">
          Skills
        </h1>
        <p className="text-muted-foreground max-w-2xl text-base sm:text-lg">
          The Claude Code skills bundled with this template — slash commands
          that set up, feed, restyle, and ship your twin. Run them from any
          Claude Code session in this repo.
        </p>
      </header>

      <ul
        aria-label="Bundled skills"
        className="grid grid-cols-1 gap-4 md:grid-cols-2"
      >
        {skills.map((skill) => (
          <li key={skill.command} className="flex">
            <SkillCard skill={skill} />
          </li>
        ))}
      </ul>
    </main>
  );
}

function SkillCard({ skill }: { skill: SkillEntry }) {
  const { command, name, description, provenance, tags, icon } = skill;
  return (
    <article className="border-border bg-card flex w-full flex-col gap-4 rounded-2xl border p-6">
      <div className="flex items-center gap-3">
        <span className="bg-primary/10 text-primary ring-primary/15 flex size-11 shrink-0 items-center justify-center rounded-xl ring-1">
          <HugeiconsIcon icon={icon} className="size-5" strokeWidth={1.5} />
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="text-foreground text-base font-semibold leading-tight tracking-tight">
            {name}
          </h2>
          <code className="bg-muted text-muted-foreground w-fit rounded px-1.5 py-0.5 font-mono text-xs">
            {command}
          </code>
        </div>
      </div>

      <p className="text-muted-foreground text-sm leading-relaxed">
        {description}
      </p>

      <p className="text-muted-foreground/80 text-xs italic">{provenance}</p>

      {tags.length > 0 ? (
        <ul className="mt-auto flex flex-wrap gap-1.5" aria-label="Tags">
          {tags.map((tag) => (
            <li
              key={tag}
              className="bg-accent text-accent-foreground rounded-full px-2 py-0.5 text-xs"
            >
              {tag}
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}
