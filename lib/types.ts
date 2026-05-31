// Shared shapes used across the app. Keep this dependency-free.

export type ProjectStatus = "live" | "archived" | "wip";

export type ProjectLink = { live?: string; repo?: string };

export type Project = {
  /** URL-safe, kebab-case, stable — React key + /projects/[slug] permalink. */
  slug: string;
  name: string;
  /** ~160 chars, shown on the card and the detail header. */
  description: string;
  /** 2–5 stack/topic chips. */
  tags: string[];
  links?: ProjectLink;
  year?: number;
  status?: ProjectStatus;
  /** Longer story shown on the detail page (optional). */
  caseStudy?: {
    problem: string;
    approach: string;
    outcome: string;
    learning?: string;
  };
  /** Public path under /public, else initials chip is shown. */
  iconPath?: string;
};

/** A retrieved + ranked passage from any RAG backend. */
export type RagChunk = {
  id: string;
  sourceName: string | null;
  content: string;
  similarity: number | null;
};

/** Streamed to the client as a `data-citation` UIMessage part. */
export type CitationData = {
  n: number;
  sourceName: string | null;
  snippet: string;
  similarity: number | null;
};
