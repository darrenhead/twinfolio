"use client";

import * as React from "react";

import type { StepProps } from "@/components/onboarding/types";
import {
  CollapsibleSection,
  TextAreaField,
  TextField,
} from "@/components/onboarding/fields";
import { AvatarUpload } from "@/components/onboarding/avatar-upload";

/** First word of a name → "Sarah". */
function firstNameOf(name: string): string {
  const t = name.trim();
  return t.split(/\s+/)[0] || t;
}

/** Persona fields we fill in automatically from name + role, so the step can
 *  stay down to two inputs. Each is overwritten on every name/role change
 *  UNLESS the owner has touched it in the advanced section below. Only the
 *  fields that actually DEPEND on name/role live here — heroSubtitle and
 *  composerPlaceholder are generic copy (seeded once at save), so deriving them
 *  per-keystroke would only clobber a pre-existing custom value for no gain. */
const DERIVED_KEYS = [
  "headline",
  "greeting",
  "shortBio",
  "subheadline",
  "positioning",
] as const;
type DerivedKey = (typeof DERIVED_KEYS)[number];

/**
 * Honest, no-AI defaults from name + role. We template the TONE (positioning),
 * state the role (headline, a thin bio), and CLEAR things we can't honestly
 * invent (the skills sub-line) — never fabricating specifics. Truly tailored
 * copy comes later from AI (once a key exists) or the interview. Anything the
 * owner edits in the advanced section is 'touched' and never overwritten.
 */
function derivedValues(name: string, role: string): Record<DerivedKey, string> {
  const first = firstNameOf(name);
  const who = first ? `${first}'s AI twin` : "an AI twin";
  const r = role.trim();
  return {
    headline: r,
    greeting: `Hi — I'm ${who}. Ask me about my work, how I think, or what I'm building.`,
    shortBio: r ? `${r}. Ask me about my work, how I think, and what I'm building.` : "",
    // A skills tagline can't be honestly inferred from a role — leave it for the
    // owner (the demo's "Full-stack · Design Systems · AI" would be wrong here).
    subheadline: "",
    positioning: r
      ? `Answer in the first person, warmly and concisely, like a thoughtful, experienced ${r}. Stay grounded in the retrieved context — never invent facts, titles, dates, or numbers. Lead with the outcome, then the how. If you don't know, say so and offer to connect.`
      : `Answer in the first person, warmly and concisely. Stay grounded in the retrieved context — never invent facts, titles, dates, or numbers. Lead with the outcome, then the how. If you don't know, say so and offer to connect.`,
  };
}

/**
 * Identity step — deliberately minimal. The owner gives a name and a role;
 * everything visitor-facing (greeting, headline, hero copy, composer prompt) is
 * derived from those. The optional disclosure exposes the full voice controls
 * for anyone who wants them now; the rest can be refined later in the admin,
 * the Theme Studio, or by letting the twin interview them.
 */
export function IdentityStep({ draft, update, touched, markTouched }: StepProps) {
  const { persona, site } = draft;
  const social = site.social;

  /** Update name or role and re-derive any untouched dependent fields. */
  const applyDerived = React.useCallback(
    (base: Partial<typeof persona>, name: string, role: string) => {
      const derived = derivedValues(name, role);
      const patch: Partial<typeof persona> = { ...base };
      for (const key of DERIVED_KEYS) {
        if (!touched.has(key)) (patch as Record<DerivedKey, string>)[key] = derived[key];
      }
      update("persona", patch);
    },
    [touched, update],
  );

  /** Mark a field touched and write it — used by the advanced controls. */
  const edit = React.useCallback(
    (key: keyof typeof persona, value: string | string[]) => {
      markTouched(key);
      update("persona", { [key]: value } as Partial<typeof persona>);
    },
    [markTouched, update],
  );

  return (
    <div className="space-y-7">
      <AvatarUpload
        name={persona.name}
        value={persona.avatar}
        onChange={(v) => update("persona", { avatar: v })}
      />

      {/* The only required inputs. */}
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          id="persona-name"
          label="Your name"
          value={persona.name}
          onChange={(v) => applyDerived({ name: v }, v, persona.role)}
          placeholder="Ada Lovelace"
          autoFocus
        />
        <TextField
          id="persona-role"
          label="Role or craft"
          value={persona.role}
          onChange={(v) => applyDerived({ role: v }, persona.name, v)}
          placeholder="Applied AI, UX Lead"
        />
      </div>

      <p className="text-sm leading-relaxed text-muted-foreground">
        That&rsquo;s all we need — your twin&rsquo;s greeting, headline, and hero copy are filled in
        from this. Tweak anything below now, or refine it later in the admin, the Theme Studio, or by
        letting your twin <span className="font-medium text-foreground">interview you</span>.
      </p>

      {/* Optional, collapsed by default. */}
      <CollapsibleSection
        title="Fine-tune voice & details"
        description="Greeting, headline, bio, and guardrails — all optional."
      >
        <TextAreaField
          id="persona-shortBio"
          label="Short bio"
          value={persona.shortBio}
          onChange={(v) => edit("shortBio", v)}
          placeholder="A sentence or two about who you are and what you build."
          rows={3}
          hint="A grounding summary. Your full story lives in the corpus you sync later."
        />

        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            id="persona-headline"
            label="Header headline"
            value={persona.headline}
            onChange={(v) => edit("headline", v)}
            placeholder="Applied AI, UX Lead at Acme"
          />
          <TextField
            id="persona-subheadline"
            label="Header sub-line"
            value={persona.subheadline}
            onChange={(v) => edit("subheadline", v)}
            placeholder="A short tagline (optional)"
          />
        </div>

        <TextAreaField
          id="persona-greeting"
          label="Chat greeting"
          value={persona.greeting}
          onChange={(v) => edit("greeting", v)}
          placeholder="Hi — I'm an AI version of {name}. Ask me about my work, projects, or background."
          rows={2}
          hint="The first message a visitor sees when the chat opens."
        />

        <TextAreaField
          id="persona-positioning"
          label="Voice & positioning"
          value={persona.positioning}
          onChange={(v) => edit("positioning", v)}
          placeholder="Answer in the first person, warmly and concisely. Stay grounded in retrieved context — never invent facts."
          rows={4}
          hint="Free-text rules injected into the system prompt — tone, framing, and how to handle unknowns."
        />

        <TextAreaField
          id="persona-guardrails"
          label="Guardrails"
          value={persona.guardrails.join("\n")}
          onChange={(v) =>
            edit(
              "guardrails",
              v
                .split("\n")
                .map((line) => line.trim())
                .filter(Boolean),
            )
          }
          placeholder={
            "Only state facts supported by the retrieved CONTEXT.\nNever fabricate employers, dates, or metrics.\nIf unsure, say so and offer to connect."
          }
          rows={4}
          hint="One hard rule per line. Enforced strictly in the system prompt."
        />
      </CollapsibleSection>

      <CollapsibleSection
        title="Where to find you"
        description="Links shown on your site — and useful context for your twin. All optional."
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            id="id-linkedin"
            label="LinkedIn"
            value={social.linkedin ?? ""}
            onChange={(v) => update("site", { social: { ...social, linkedin: v } })}
            placeholder="https://linkedin.com/in/you"
          />
          <TextField
            id="id-x"
            label="X"
            value={social.x ?? ""}
            onChange={(v) => update("site", { social: { ...social, x: v } })}
            placeholder="https://x.com/you"
          />
          <TextField
            id="id-instagram"
            label="Instagram"
            value={social.instagram ?? ""}
            onChange={(v) => update("site", { social: { ...social, instagram: v } })}
            placeholder="https://instagram.com/you"
          />
          <TextField
            id="id-github"
            label="GitHub"
            value={social.github ?? ""}
            onChange={(v) => update("site", { social: { ...social, github: v } })}
            placeholder="https://github.com/you"
          />
          <TextField
            id="id-email"
            label="Email"
            value={social.email ?? ""}
            onChange={(v) => update("site", { social: { ...social, email: v } })}
            placeholder="you@example.com"
          />
        </div>
      </CollapsibleSection>
    </div>
  );
}

export default IdentityStep;
