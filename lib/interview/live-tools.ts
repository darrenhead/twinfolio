// ─────────────────────────────────────────────────────────────────────────────
// Gemini Live function-calling tools that carry PARAMETERS (so they need the
// @google/genai `Type` enum). Kept apart from types.ts — which stays
// dependency-free so light client components can import its types without
// pulling the genai web build into their bundles. Imported only by the token
// route (server) and the browser live-session, both of which already load genai.
// ─────────────────────────────────────────────────────────────────────────────
import { Type } from "@google/genai";

import { READ_URL_TOOL_NAME } from "@/lib/interview/types";

/**
 * Lets the voice twin fetch and read a URL the owner shares mid-interview — a
 * project page, article, repo, or portfolio link — so it understands the work
 * and can ask informed follow-ups instead of asking the owner to recite it. The
 * page is saved into the corpus, and the browser fulfils the call by POSTing to
 * /api/corpus/url. The token constraints and the browser connect config must
 * declare the SAME tools, so both import this.
 */
export const READ_URL_TOOL = {
  functionDeclarations: [
    {
      name: READ_URL_TOOL_NAME,
      description:
        "Fetch and read the content at a web URL the owner shares (a project page, article, repo, portfolio, etc.). Call this whenever the owner gives you a link or asks you to look at one, so you can understand it and ask informed follow-ups. The page is saved into their corpus. After it returns, briefly confirm what you found (e.g. the title and what it's about), then continue. Only http(s) URLs work.",
      parameters: {
        type: Type.OBJECT,
        properties: {
          url: {
            type: Type.STRING,
            description: "The absolute http(s) URL to fetch and read.",
          },
        },
        required: ["url"],
      },
    },
  ],
};
