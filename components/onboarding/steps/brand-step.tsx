"use client";

import { Palette } from "lucide-react";

import type { StepProps } from "@/components/onboarding/types";
import { OnboardingThemePicker } from "@/components/onboarding/theme-picker";
import { CollapsibleSection, TextField } from "@/components/onboarding/fields";
import { Switch } from "@/components/ui/switch";

/**
 * Brand step — site identity (name + tagline), the theme experience (the star
 * of this step, previewed live beside it), and an optional disclosure for
 * social links, the header CTA, and the "powered by" credit.
 */
export function BrandStep({ draft, update, themePayload, setThemePayload }: StepProps) {
  const { site, cta, persona } = draft;
  const social = site.social;

  return (
    <div className="space-y-7">
      {/* Site identity */}
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          id="site-name"
          label="Site name"
          value={site.name}
          onChange={(v) => update("site", { name: v })}
          placeholder={persona.name || "Your name"}
          hint="Shown in the title bar and metadata."
        />
        <TextField
          id="site-tagline"
          label="Tagline"
          value={site.tagline}
          onChange={(v) => update("site", { tagline: v })}
          placeholder="An AI version of me, trained on my story."
          hint="A one-liner under the site name."
        />
      </div>

      {/* Theme — the star; the live preview pane reflects every choice. */}
      <section className="space-y-4 border-t border-border/50 pt-6">
        <div className="space-y-1">
          <h3 className="flex items-center gap-2 text-sm font-medium">
            <Palette className="size-4 text-muted-foreground" aria-hidden />
            Theme
          </h3>
          <p className="text-xs text-muted-foreground">
            Roll the dice, generate from a vibe, or pick a starter palette — the preview updates
            instantly. Leave it untouched to keep the current theme.
          </p>
        </div>
        <OnboardingThemePicker themePayload={themePayload} setThemePayload={setThemePayload} />
      </section>

      {/* Optional: links, header CTA, footer credit. */}
      <CollapsibleSection
        title="Links, call-to-action & footer"
        description="Social links, your header button, and the “powered by” credit — all optional."
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            id="social-github"
            label="GitHub"
            value={social.github ?? ""}
            onChange={(v) => update("site", { social: { ...social, github: v } })}
            placeholder="https://github.com/you"
          />
          <TextField
            id="social-linkedin"
            label="LinkedIn"
            value={social.linkedin ?? ""}
            onChange={(v) => update("site", { social: { ...social, linkedin: v } })}
            placeholder="https://linkedin.com/in/you"
          />
          <TextField
            id="social-x"
            label="X"
            value={social.x ?? ""}
            onChange={(v) => update("site", { social: { ...social, x: v } })}
            placeholder="https://x.com/you"
          />
          <TextField
            id="social-email"
            label="Email"
            value={social.email ?? ""}
            onChange={(v) => update("site", { social: { ...social, email: v } })}
            placeholder="you@example.com"
          />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            id="cta-label"
            label="Header button label"
            value={cta.label}
            onChange={(v) => update("cta", { label: v })}
            placeholder="Get in touch"
          />
          <TextField
            id="cta-href"
            label="Header button link"
            value={cta.href}
            onChange={(v) => update("cta", { href: v })}
            placeholder="/contact"
          />
        </div>

        <label
          htmlFor="powered-by"
          className="-mx-2 flex items-center justify-between gap-4 rounded-lg px-2 py-2 transition-colors hover:bg-muted/50"
        >
          <span className="space-y-0.5">
            <span className="block text-sm font-medium">
              Show &ldquo;Powered by Twinfolio&rdquo;
            </span>
            <span className="block text-xs text-muted-foreground">
              A small footer credit. Turn it off for a fully white-label site.
            </span>
          </span>
          <Switch
            id="powered-by"
            checked={site.poweredBy}
            onCheckedChange={(checked) => update("site", { poweredBy: checked })}
          />
        </label>
      </CollapsibleSection>
    </div>
  );
}

export default BrandStep;
