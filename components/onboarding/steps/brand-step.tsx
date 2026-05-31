"use client";

import Link from "next/link";
import { Check, Palette } from "lucide-react";

import type { StepProps } from "@/components/onboarding/types";
import { PRESETS, presetSwatches } from "@/lib/theme/presets";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

/**
 * Brand step — social links, the header CTA, the "powered by" toggle, and a
 * starter-theme picker. Selecting a preset hands its full ThemePayload up via
 * setThemePayload so the live preview (and Save) can apply it.
 */
export function BrandStep({ draft, update, themePayload, setThemePayload }: StepProps) {
  const { site, cta } = draft;
  const social = site.social;

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h2 className="text-xl font-semibold tracking-tight">Brand &amp; look</h2>
        <p className="text-sm text-muted-foreground">
          How visitors reach you, your primary call-to-action, and the overall theme of the site.
        </p>
      </header>

      {/* Social links */}
      <section className="space-y-4">
        <div className="space-y-1">
          <h3 className="text-sm font-medium">Social links</h3>
          <p className="text-xs text-muted-foreground">
            Optional. Empty fields are simply hidden on the site.
          </p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <SocialField
            id="social-github"
            label="GitHub"
            value={social.github ?? ""}
            onChange={(v) => update("site", { social: { ...social, github: v } })}
            placeholder="https://github.com/you"
          />
          <SocialField
            id="social-linkedin"
            label="LinkedIn"
            value={social.linkedin ?? ""}
            onChange={(v) => update("site", { social: { ...social, linkedin: v } })}
            placeholder="https://linkedin.com/in/you"
          />
          <SocialField
            id="social-x"
            label="X"
            value={social.x ?? ""}
            onChange={(v) => update("site", { social: { ...social, x: v } })}
            placeholder="https://x.com/you"
          />
          <SocialField
            id="social-email"
            label="Email"
            value={social.email ?? ""}
            onChange={(v) => update("site", { social: { ...social, email: v } })}
            placeholder="you@example.com"
          />
        </div>
      </section>

      {/* Header CTA */}
      <section className="space-y-4 border-t border-border/50 pt-8">
        <div className="space-y-1">
          <h3 className="text-sm font-medium">Header call-to-action</h3>
          <p className="text-xs text-muted-foreground">
            The primary button in the header — usually a way to book a call or get in touch.
          </p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="cta-label">Button label</Label>
            <Input
              id="cta-label"
              value={cta.label}
              onChange={(e) => update("cta", { label: e.target.value })}
              placeholder="Book a call"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cta-href">Button link</Label>
            <Input
              id="cta-href"
              value={cta.href}
              onChange={(e) => update("cta", { href: e.target.value })}
              placeholder="/contact"
            />
          </div>
        </div>
      </section>

      {/* Powered-by toggle — borderless row with a subtle hover. */}
      <section className="border-t border-border/50 pt-8">
        <label
          htmlFor="powered-by"
          className="-mx-2 flex items-center justify-between gap-4 rounded-lg px-2 py-2 transition-colors hover:bg-muted/50"
        >
          <span className="space-y-0.5">
            <span className="block text-sm font-medium">Show &ldquo;Powered by Twinfolio&rdquo;</span>
            <span className="block text-xs text-muted-foreground">
              A small credit in the footer. Turn it off for a fully white-label site.
            </span>
          </span>
          <Switch
            id="powered-by"
            checked={site.poweredBy}
            onCheckedChange={(checked) => update("site", { poweredBy: checked })}
          />
        </label>
      </section>

      {/* Theme presets */}
      <section className="space-y-4 border-t border-border/50 pt-8">
        <div className="space-y-1">
          <h3 className="flex items-center gap-2 text-sm font-medium">
            <Palette className="size-4 text-muted-foreground" aria-hidden />
            Theme
          </h3>
          <p className="text-xs text-muted-foreground">
            Pick a starter palette. The live preview updates instantly. Leave it untouched to keep
            the current theme.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {PRESETS.map((preset) => {
            const swatches = presetSwatches(preset);
            const selected = themePayload === preset.payload;
            return (
              <button
                key={preset.name}
                type="button"
                onClick={() => setThemePayload(preset.payload)}
                aria-pressed={selected}
                className={cn(
                  "group relative flex flex-col gap-3 rounded-xl border bg-card/60 p-4 text-left transition-colors",
                  selected
                    ? "border-primary ring-2 ring-primary/30"
                    : "border-border/60 hover:border-primary/50 hover:bg-card",
                )}
              >
                <span className="flex items-center justify-between">
                  <span className="text-sm font-medium">{preset.name}</span>
                  {selected ? (
                    <span className="flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Check className="size-3" aria-hidden />
                    </span>
                  ) : null}
                </span>
                <span className="flex gap-1.5" aria-hidden>
                  {swatches.map((color, i) => (
                    <span
                      key={i}
                      className="size-7 flex-1 rounded-md border border-border/60"
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </span>
              </button>
            );
          })}
        </div>

        <p className="text-xs text-muted-foreground">
          Want full control of colors, fonts, radius, and shadows?{" "}
          <Link
            href="/admin/theme"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Open the Theme Studio
          </Link>{" "}
          after setup.
        </p>
      </section>
    </div>
  );
}

function SocialField({
  id,
  label,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  label: string;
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
    </div>
  );
}

export default BrandStep;
