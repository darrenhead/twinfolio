import { z } from "zod";

// ─────────────────────────────────────────────────────────────────────────────
// TwinfolioConfig — the editable, git-committed shape (twinfolio.json).
// Defaults below make the site render meaningfully with zero setup.
// ─────────────────────────────────────────────────────────────────────────────

const projectSchema = z.object({
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  tags: z.array(z.string()).default([]),
  links: z.object({ live: z.string().optional(), repo: z.string().optional() }).optional(),
  year: z.number().optional(),
  status: z.enum(["live", "archived", "wip"]).optional(),
  caseStudy: z
    .object({
      problem: z.string(),
      approach: z.string(),
      outcome: z.string(),
      learning: z.string().optional(),
    })
    .optional(),
  iconPath: z.string().optional(),
});

export const twinfolioConfigSchema = z.object({
  site: z.object({
    name: z.string(),
    url: z.string(),
    tagline: z.string(),
    description: z.string(),
    social: z.object({
      github: z.string().optional(),
      linkedin: z.string().optional(),
      x: z.string().optional(),
      instagram: z.string().optional(),
      email: z.string().optional(),
    }),
    /** Optional brand logo (small inline data URL or public path), used when
     *  `logoStyle` is "upload". */
    logo: z.string().default(""),
    /** How the brand mark renders in the header/sidebar:
     *  - "wordmark"  → the site name as text (default)
     *  - "upload"    → the uploaded `logo` image
     *  - "photo"     → reuse the persona avatar
     *  - "monogram"  → initials on the brand color */
    logoStyle: z.enum(["wordmark", "upload", "photo", "monogram"]).default("wordmark"),
    poweredBy: z.boolean(),
    /** Show the grounding "sources" receipts (the [N] markers + clickable source
     *  panel) to visitors. Off = the twin still grounds answers in the corpus,
     *  but never reveals what it pulled from (privacy). Defaults on. */
    showSources: z.boolean().default(true),
  }),
  persona: z.object({
    name: z.string(),
    role: z.string(),
    shortBio: z.string(),
    /** Free-text voice/positioning rules injected into the system prompt. */
    positioning: z.string(),
    /** Hard rules the twin must follow. */
    guardrails: z.array(z.string()),
    /** First message shown in the chat. */
    greeting: z.string(),
    /** Public path to a square avatar (e.g. /avatar.png). Falls back to a monogram. */
    avatar: z.string().default(""),
    /** Header role line, e.g. "Applied AI, UX Lead at Google". Defaults to role. */
    headline: z.string().default(""),
    /** Header sub-line, e.g. "GenUX/UI · LLM Evals · Autoraters". */
    subheadline: z.string().default(""),
    /** Big hero subtitle under "Hey, I'm {name}." */
    heroSubtitle: z.string().default("Ask me about my work, my taste, or what I'm building."),
    /** Composer placeholder, e.g. "What is Applied AI?" */
    composerPlaceholder: z.string().default(""),
  }),
  /** Primary header CTA ("Book a call"). */
  cta: z.object({ label: z.string(), href: z.string() }),
  models: z.object({
    default: z.string(),
    fallbacks: z.array(z.string()),
    presets: z.object({ cheap: z.string(), balanced: z.string(), best: z.string() }),
    /** Which preset tiers the chat exposes as a quick-switch. All off → the
     *  composer offers only the default model. */
    presetsEnabled: z
      .object({ cheap: z.boolean(), balanced: z.boolean(), best: z.boolean() })
      .default({ cheap: true, balanced: true, best: true }),
    routing: z.object({
      sort: z.enum(["price", "throughput", "latency"]).optional(),
      allow_fallbacks: z.boolean(),
      require_parameters: z.boolean(),
    }),
  }),
  usage: z.object({
    enabled: z.boolean(),
    caps: z.object({
      siteDailyTokens: z.number(),
      siteDailyTurns: z.number(),
      perVisitorDailyTurns: z.number(),
    }),
    estimate: z.object({ simple: z.number(), complex: z.number() }),
    limitMessage: z.string(),
  }),
  rag: z.object({
    /** "local" = fast embeddings index in content/.vectors.json (no DB, sub-1s);
     *  "filesearch" = managed Gemini File Search; "none" = persona-only. */
    backend: z.enum(["filesearch", "local", "none"]),
    storeName: z.string(),
    retrievalModel: z.string(),
    /** Embedding model for the local backend (query + document vectors). */
    embeddingModel: z.string().default("gemini-embedding-001"),
    topK: z.number(),
    contentDir: z.string(),
    /** Pasted "your story" from onboarding — provisioning writes this to
     *  content/your-story.md before indexing, so it grounds the twin. */
    seedText: z.string().default(""),
  }),
  /** Owner self-interview: the twin interviews you (text or Gemini Live voice)
   *  and distils the transcript into the corpus. Rates live in
   *  lib/interview/pricing.ts (they churn); only model/voice choices are here. */
  interview: z.object({
    /** Master switch for the interview feature + the onboarding button. */
    enabled: z.boolean().default(true),
    /** Offer the realtime Gemini Live voice mode (needs a Gemini key). */
    voiceEnabled: z.boolean().default(true),
    /** Gemini Live model for realtime voice. Editable — preview ids churn. */
    liveModel: z.string().default("gemini-3.1-flash-live-preview"),
    /** Prebuilt Live voice (e.g. Puck, Charon, Kore, Fenrir, Aoede). */
    voiceName: z.string().default("Puck"),
    /** Spoken language for the voice interview, BCP-47 (e.g. "es-ES", "fr-FR",
     *  "de-DE", "ja-JP"). Empty = English. The Live API speaks this language. */
    voiceLanguage: z.string().default(""),
    /** Optional model id for the TEXT interview brain. Empty → models.default. */
    textModel: z.string().default(""),
  }),
  projects: z.array(projectSchema),
});

export type TwinfolioConfig = z.infer<typeof twinfolioConfigSchema>;

export const DEFAULT_CONFIG: TwinfolioConfig = {
  site: {
    name: "Twinfolio",
    url: "http://localhost:3000",
    tagline: "An AI version of me, trained on my story.",
    description:
      "A personal portfolio with a chat that answers as me — grounded in my real work and background.",
    social: {},
    logo: "",
    logoStyle: "wordmark",
    poweredBy: true,
    showSources: true,
  },
  persona: {
    name: "Your Name",
    role: "Your Role",
    shortBio:
      "I build things. Replace this with a sentence or two about who you are. Then drop your real story into the content/ folder and run the corpus sync.",
    positioning:
      "Answer in the first person, in the owner's voice — calibrated and concise, never sycophantic (no 'great question!' filler). Lead with the substance. Stay strictly grounded in the retrieved context: never invent facts, titles, dates, or numbers, and when the context doesn't cover something, say so plainly (\"I haven't written about that\") instead of guessing — then offer to connect.",
    guardrails: [
      "Only state facts supported by the retrieved CONTEXT for this turn.",
      "Never fabricate employers, dates, metrics, or credentials.",
      "When retrieval is empty or low-confidence, decline plainly (\"I haven't written about that\") rather than guessing.",
      "Be direct and calibrated — no flattery, no 'great question', no filler.",
    ],
    greeting:
      "Hi — I'm an AI version of the site owner. Ask me about my work, projects, or background.",
    avatar: "",
    headline: "",
    subheadline: "",
    heroSubtitle: "Ask me about my work, my taste, or what I'm building.",
    composerPlaceholder: "",
  },
  cta: { label: "Get in touch", href: "/contact" },
  models: {
    default: "google/gemini-2.0-flash-001",
    fallbacks: ["google/gemini-2.0-flash-001", "anthropic/claude-3.5-haiku", "openai/gpt-4o-mini"],
    presets: {
      cheap: "google/gemini-2.0-flash-001",
      balanced: "anthropic/claude-3.5-haiku",
      best: "anthropic/claude-3.5-sonnet",
    },
    presetsEnabled: { cheap: true, balanced: true, best: true },
    // allow_fallbacks defaults OFF so a free/cheap default can never SILENTLY
    // bill the owner via a paid fallback when it's rate-limited. The admin can
    // opt in (with a cost warning) for resilience.
    routing: { sort: "price", allow_fallbacks: false, require_parameters: false },
  },
  usage: {
    enabled: true,
    caps: { siteDailyTokens: 1_000_000, siteDailyTurns: 2_000, perVisitorDailyTurns: 40 },
    estimate: { simple: 1500, complex: 4000 },
    limitMessage:
      "This demo runs on the owner's own AI budget, which is spent for today. Please check back tomorrow.",
  },
  rag: {
    backend: "local",
    storeName: "",
    retrievalModel: "gemini-flash-lite-latest",
    embeddingModel: "gemini-embedding-001",
    topK: 8,
    contentDir: "content",
    seedText: "",
  },
  interview: {
    enabled: true,
    voiceEnabled: true,
    liveModel: "gemini-3.1-flash-live-preview",
    voiceName: "Puck",
    voiceLanguage: "",
    textModel: "",
  },
  projects: [],
};
