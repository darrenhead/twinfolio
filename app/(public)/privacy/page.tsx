import type { Metadata } from "next";

import { config } from "@/lib/config";
import { LegalShell } from "@/components/legal/legal-shell";

// ─────────────────────────────────────────────────────────────────────────────
// ⚠️ STARTER TEMPLATE — review & customize before you rely on this. It is NOT
// legal advice. The text below truthfully describes Twinfolio's DEFAULT
// architecture (no database, localStorage-only chats, third-party AI providers).
// If your deployment differs — you add analytics, a database, accounts, or a
// different host — edit this to match, and set your governing jurisdiction.
// ─────────────────────────────────────────────────────────────────────────────

export const metadata: Metadata = {
  title: "Privacy",
  description: "How this site handles your data.",
};

/** Owner-editable effective date for this policy. */
const LAST_UPDATED = "June 2026";

export default function PrivacyPage() {
  const owner = config.persona.name;
  const email = config.site.social.email;

  return (
    <LegalShell title="Privacy" updated={LAST_UPDATED}>
      <p>
        This Privacy Policy explains how this site (&ldquo;the site&rdquo;,
        &ldquo;we&rdquo;) handles information when you use the chat and browse it.
        This is the personal AI portfolio of {owner}.
      </p>

      <h2>The short version</h2>
      <p>
        This site is intentionally minimal: it has <strong>no database</strong>, no
        account system, and does not track you across the web. Your conversations
        stay in your own browser. The one thing that leaves your device is the text
        you send to the chat, which is processed by third-party AI providers to
        generate a reply.
      </p>

      <h2>What stays on your device</h2>
      <ul>
        <li>
          <strong>Conversations.</strong> Your chat history is stored only in your
          browser&rsquo;s <strong>localStorage</strong>. It is never sent to or
          stored on our servers. Clearing your site data erases it.
        </li>
        <li>
          <strong>Preferences.</strong> Light/dark theme and sidebar state are
          stored locally as functional settings.
        </li>
      </ul>

      <h2>What we process on the server</h2>
      <ul>
        <li>
          <strong>Fair-use limits.</strong> To keep the chat available for everyone
          on the owner&rsquo;s budget, we count requests against daily caps. This
          uses a random visitor identifier (a <code>tw_v</code> cookie) and
          short-lived, in-memory counters. The identifier is not linked to your name
          and is not used for advertising or cross-site tracking.
        </li>
        <li>
          <strong>Your messages &rarr; AI providers.</strong> When you send a
          message, its text is forwarded to third-party AI services to generate a
          response:{" "}
          <a href="https://openrouter.ai/privacy" target="_blank" rel="noreferrer">
            OpenRouter
          </a>{" "}
          (model routing) and, for retrieval over the owner&rsquo;s material,{" "}
          <a
            href="https://ai.google.dev/gemini-api/terms"
            target="_blank"
            rel="noreferrer"
          >
            Google Gemini
          </a>
          . These providers process your input under their own terms. Please
          don&rsquo;t share sensitive personal information in the chat.
        </li>
      </ul>

      <h2>What we don&rsquo;t do</h2>
      <ul>
        <li>No accounts, passwords, or profiles for visitors.</li>
        <li>No advertising, ad networks, or cross-site tracking.</li>
        <li>No selling of personal information.</li>
      </ul>

      <h2>Hosting &amp; logs</h2>
      <p>
        The site is typically hosted on a serverless platform (for example,
        Vercel), which may keep standard, short-lived request logs (such as IP
        address and user agent) for security and reliability. If you self-host or
        add analytics, update this section to reflect that.
      </p>

      <h2>Your choices</h2>
      <ul>
        <li>
          Clear your browser&rsquo;s site data to remove all locally-stored chats
          and preferences.
        </li>
        <li>
          Use the chat without entering personal details — it works fine with
          general questions.
        </li>
        {email ? (
          <li>
            Questions or requests? Contact{" "}
            <a href={`mailto:${email}`}>{email}</a>.
          </li>
        ) : null}
      </ul>

      <h2>Children</h2>
      <p>
        This site is not directed to children under 13 (or the minimum age in your
        country) and does not knowingly collect their information.
      </p>

      <h2>Changes</h2>
      <p>
        We may update this policy; material changes will be reflected by the
        &ldquo;last updated&rdquo; date above.
      </p>
    </LegalShell>
  );
}
