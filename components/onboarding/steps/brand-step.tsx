"use client";

import { Palette } from "lucide-react";

import type { StepProps } from "@/components/onboarding/types";
import { OnboardingThemePicker } from "@/components/onboarding/theme-picker";
import { CollapsibleSection, TextField } from "@/components/onboarding/fields";
import { Switch } from "@/components/ui/switch";

/**
 * Brand step — theme-first. The site name + tagline are inferred from the
 * identity (and can be refined later in the admin / interview), so this step is
 * just the theme experience (previewed live across the whole page) plus an
 * optional disclosure for social links, the header CTA, and the footer credit.
 */
export function BrandStep({ draft, update, themePayload, setThemePayload }: StepProps) {
  const { site, cta } = draft;

  return (
    <div className="space-y-7">
      {/* Theme — the focus of this step; the whole page previews it live. */}
      <section className="space-y-4">
        <div className="space-y-1">
          <h3 className="flex items-center gap-2 text-sm font-medium">
            <Palette className="size-4 text-muted-foreground" aria-hidden />
            Theme
          </h3>
          <p className="text-xs text-muted-foreground">
            Roll the dice or pick a starter palette — the whole page (colors, corners, shadows,
            fonts) updates instantly. Leave it untouched to keep the current theme.
          </p>
        </div>
        <OnboardingThemePicker themePayload={themePayload} setThemePayload={setThemePayload} />
      </section>

      {/* Optional: header CTA + footer credit. (Social links live on Identity.) */}
      <CollapsibleSection
        title="Call-to-action & footer"
        description="Your header button and the “powered by” credit — all optional."
      >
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
