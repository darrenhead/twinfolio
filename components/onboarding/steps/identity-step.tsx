"use client";

import type { StepProps } from "@/components/onboarding/types";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

/**
 * Identity step — who the twin is and what the site is called.
 * Writes into `persona` (name/role/bio/voice/guardrails) and `site` (name/tagline).
 */
export function IdentityStep({ draft, update }: StepProps) {
  const { persona, site } = draft;

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h2 className="text-xl font-semibold tracking-tight">Who is your twin?</h2>
        <p className="text-sm text-muted-foreground">
          This is the identity your AI speaks from. It shows up in the header, the hero, and the
          system prompt that grounds every answer.
        </p>
      </header>

      {/* Name + role */}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          id="persona-name"
          label="Name"
          hint="The person the twin represents."
          value={persona.name}
          onChange={(v) => update("persona", { name: v })}
          placeholder="Ada Lovelace"
        />
        <Field
          id="persona-role"
          label="Role"
          hint="Your headline title or craft."
          value={persona.role}
          onChange={(v) => update("persona", { role: v })}
          placeholder="Applied AI, UX Lead"
        />
      </div>

      {/* Short bio */}
      <div className="space-y-1.5">
        <Label htmlFor="persona-shortBio">Short bio</Label>
        <Textarea
          id="persona-shortBio"
          value={persona.shortBio}
          onChange={(e) => update("persona", { shortBio: e.target.value })}
          placeholder="A sentence or two about who you are and what you build."
          rows={3}
        />
        <p className="text-xs text-muted-foreground">
          A grounding summary. Your full story lives in the corpus you sync later.
        </p>
      </div>

      {/* Header lines */}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          id="persona-headline"
          label="Header headline"
          hint='e.g. "Applied AI, UX Lead at Acme"'
          value={persona.headline}
          onChange={(v) => update("persona", { headline: v })}
          placeholder="Applied AI, UX Lead at Acme"
        />
        <Field
          id="persona-subheadline"
          label="Header sub-line"
          hint='e.g. "GenUX · LLM Evals · Autoraters"'
          value={persona.subheadline}
          onChange={(v) => update("persona", { subheadline: v })}
          placeholder="GenUX · LLM Evals · Autoraters"
        />
      </div>

      {/* Greeting */}
      <div className="space-y-1.5">
        <Label htmlFor="persona-greeting">Chat greeting</Label>
        <Textarea
          id="persona-greeting"
          value={persona.greeting}
          onChange={(e) => update("persona", { greeting: e.target.value })}
          placeholder="Hi — I'm an AI version of {name}. Ask me about my work, projects, or background."
          rows={2}
        />
        <p className="text-xs text-muted-foreground">
          The first message a visitor sees when the chat opens.
        </p>
      </div>

      {/* Positioning / voice */}
      <div className="space-y-1.5">
        <Label htmlFor="persona-positioning">Voice &amp; positioning</Label>
        <Textarea
          id="persona-positioning"
          value={persona.positioning}
          onChange={(e) => update("persona", { positioning: e.target.value })}
          placeholder="Answer in the first person, warmly and concisely. Stay grounded in retrieved context — never invent facts."
          rows={4}
        />
        <p className="text-xs text-muted-foreground">
          Free-text rules injected into the system prompt. Tone, framing, and how to handle
          unknowns.
        </p>
      </div>

      {/* Guardrails (one per line) */}
      <div className="space-y-1.5">
        <Label htmlFor="persona-guardrails">Guardrails</Label>
        <Textarea
          id="persona-guardrails"
          value={persona.guardrails.join("\n")}
          onChange={(e) =>
            update("persona", {
              guardrails: e.target.value
                .split("\n")
                .map((line) => line.trim())
                .filter((line) => line.length > 0),
            })
          }
          placeholder={
            "Only state facts supported by the retrieved CONTEXT.\nNever fabricate employers, dates, or metrics.\nIf unsure, say so and offer to connect."
          }
          rows={4}
        />
        <p className="text-xs text-muted-foreground">
          One hard rule per line. These are enforced strictly in the system prompt.
        </p>
      </div>

      {/* Site name + tagline */}
      <div className="grid gap-5 border-t border-border/50 pt-8 sm:grid-cols-2">
        <Field
          id="site-name"
          label="Site name"
          hint="Shown in the title bar and metadata."
          value={site.name}
          onChange={(v) => update("site", { name: v })}
          placeholder="Twinfolio"
        />
        <Field
          id="site-tagline"
          label="Tagline"
          hint="A one-liner under the site name."
          value={site.tagline}
          onChange={(v) => update("site", { tagline: v })}
          placeholder="An AI version of me, trained on my story."
        />
      </div>
    </div>
  );
}

/** Small labelled single-line input with helper text. */
function Field({
  id,
  label,
  hint,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export default IdentityStep;
