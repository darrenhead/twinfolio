"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import type { StepProps } from "@/components/onboarding/types";
import {
  CollapsibleSection,
  TextAreaField,
  TextField,
} from "@/components/onboarding/fields";
import { AvatarUpload } from "@/components/onboarding/avatar-upload";
import { LogoUpload } from "@/components/admin/logo-upload";
import { Label } from "@/components/ui/label";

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
function derivedValues(
  t: ReturnType<typeof useTranslations>,
  name: string,
  role: string,
): Record<DerivedKey, string> {
  const first = firstNameOf(name);
  const who = first ? t("identity.derived.whoNamed", { first }) : t("identity.derived.whoUnnamed");
  const r = role.trim();
  return {
    headline: r,
    greeting: t("identity.derived.greeting", { who }),
    shortBio: r ? t("identity.derived.shortBio", { role: r }) : "",
    // A skills tagline can't be honestly inferred from a role — leave it for the
    // owner (the demo's "Full-stack · Design Systems · AI" would be wrong here).
    subheadline: "",
    positioning: r
      ? t("identity.derived.positioningWithRole", { role: r })
      : t("identity.derived.positioning"),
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
  const t = useTranslations("onboarding");
  const { persona, site } = draft;
  const social = site.social;

  /** Update name or role and re-derive any untouched dependent fields. */
  const applyDerived = React.useCallback(
    (base: Partial<typeof persona>, name: string, role: string) => {
      const derived = derivedValues(t, name, role);
      const patch: Partial<typeof persona> = { ...base };
      for (const key of DERIVED_KEYS) {
        if (!touched.has(key)) (patch as Record<DerivedKey, string>)[key] = derived[key];
      }
      update("persona", patch);
    },
    [t, touched, update],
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
          label={t("identity.name.label")}
          value={persona.name}
          onChange={(v) => applyDerived({ name: v }, v, persona.role)}
          placeholder={t("identity.name.placeholder")}
          autoFocus
        />
        <TextField
          id="persona-role"
          label={t("identity.role.label")}
          value={persona.role}
          onChange={(v) => applyDerived({ role: v }, persona.name, v)}
          placeholder={t("identity.role.placeholder")}
        />
      </div>

      <p className="text-sm leading-relaxed text-muted-foreground">
        {t.rich("identity.derivedHint", {
          interview: (chunks) => (
            <span className="font-medium text-foreground">{chunks}</span>
          ),
        })}
      </p>

      {/* Person-first, brand-aware: if you represent an org, its name + logo
          become the site's brand mark (sidebar). You stay the persona/voice.
          Filling this in sets site.name/logo; leaving it blank derives the
          site name from your persona name (the individual case). */}
      <CollapsibleSection
        title={t("identity.org.title")}
        description={t("identity.org.description")}
      >
        <div className="space-y-5">
          <TextField
            id="org-name"
            label={t("identity.org.nameLabel")}
            value={site.name}
            onChange={(v) => update("site", { name: v })}
            placeholder={t("identity.org.namePlaceholder")}
          />
          <div className="space-y-1.5">
            <Label>{t("identity.org.logoLabel")}</Label>
            <LogoUpload
              value={site.logo}
              // Uploading an org logo also switches the brand to use it (else it
              // sits in config unused and the rail keeps showing the persona);
              // clearing it reverts to the name wordmark.
              onChange={(v) => update("site", { logo: v, logoStyle: v ? "upload" : "wordmark" })}
            />
          </div>
        </div>
      </CollapsibleSection>

      {/* Optional, collapsed by default. */}
      <CollapsibleSection
        title={t("identity.voiceSection.title")}
        description={t("identity.voiceSection.description")}
      >
        <TextAreaField
          id="persona-shortBio"
          label={t("identity.shortBio.label")}
          value={persona.shortBio}
          onChange={(v) => edit("shortBio", v)}
          placeholder={t("identity.shortBio.placeholder")}
          rows={3}
          hint={t("identity.shortBio.hint")}
        />

        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            id="persona-headline"
            label={t("identity.headline.label")}
            value={persona.headline}
            onChange={(v) => edit("headline", v)}
            placeholder={t("identity.headline.placeholder")}
          />
          <TextField
            id="persona-subheadline"
            label={t("identity.subheadline.label")}
            value={persona.subheadline}
            onChange={(v) => edit("subheadline", v)}
            placeholder={t("identity.subheadline.placeholder")}
          />
        </div>

        <TextAreaField
          id="persona-greeting"
          label={t("identity.greeting.label")}
          value={persona.greeting}
          onChange={(v) => edit("greeting", v)}
          // The placeholder string contains an ICU {name} var — supply it (the
          // typed name, or the name-field example) so it renders as a live
          // sample instead of throwing FORMATTING_ERROR.
          placeholder={t("identity.greeting.placeholder", {
            name: persona.name.trim() || t("identity.name.placeholder"),
          })}
          rows={2}
          hint={t("identity.greeting.hint")}
        />

        <TextAreaField
          id="persona-positioning"
          label={t("identity.positioning.label")}
          value={persona.positioning}
          onChange={(v) => edit("positioning", v)}
          placeholder={t("identity.positioning.placeholder")}
          rows={4}
          hint={t("identity.positioning.hint")}
        />

        <TextAreaField
          id="persona-guardrails"
          label={t("identity.guardrails.label")}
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
          placeholder={t("identity.guardrails.placeholder")}
          rows={4}
          hint={t("identity.guardrails.hint")}
        />
      </CollapsibleSection>

      <CollapsibleSection
        title={t("identity.linksSection.title")}
        description={t("identity.linksSection.description")}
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
            label={t("identity.email.label")}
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
