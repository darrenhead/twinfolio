"use client";

import { Plus, Trash2 } from "lucide-react";
import { useConfigEditor, SectionHeader, SaveBar, EditorStatus } from "../_lib";
import type { TwinfolioConfig } from "@/lib/config/schema";
import { AvatarUpload } from "@/components/onboarding/avatar-upload";
import { CollapsibleSection } from "@/components/admin/collapsible-section";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export default function IdentityPage() {
  const { config, setConfig, state, error, save } = useConfigEditor();

  if (!config) {
    return (
      <>
        <SectionHeader title="Identity" />
        <EditorStatus state={state} error={error} />
      </>
    );
  }

  const patchPersona = (p: Partial<TwinfolioConfig["persona"]>) =>
    setConfig({ ...config, persona: { ...config.persona, ...p } });
  const patchSite = (s: Partial<TwinfolioConfig["site"]>) =>
    setConfig({ ...config, site: { ...config.site, ...s } });
  const patchSocial = (s: Partial<TwinfolioConfig["site"]["social"]>) =>
    setConfig({ ...config, site: { ...config.site, social: { ...config.site.social, ...s } } });

  const setGuardrails = (lines: string[]) => patchPersona({ guardrails: lines });

  return (
    <>
      <SectionHeader
        title="Identity"
        description="Who your twin is and how it speaks — this shapes the system prompt. (Your projects live under Knowledge.)"
      />

      <div className="space-y-6">
        <CollapsibleSection title="Persona" description="Name, role, photo, and voice." defaultOpen>
          <div className="space-y-4">
            <AvatarUpload
              name={config.persona.name}
              value={config.persona.avatar}
              onChange={(dataUrl) => patchPersona({ avatar: dataUrl })}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name">
                <Input
                  value={config.persona.name}
                  onChange={(e) => patchPersona({ name: e.target.value })}
                  placeholder="Your Name"
                />
              </Field>
              <Field label="Role">
                <Input
                  value={config.persona.role}
                  onChange={(e) => patchPersona({ role: e.target.value })}
                  placeholder="Product Engineer"
                />
              </Field>
            </div>
            <Field label="Short bio" hint="One or two sentences. Shown on the hero.">
              <Textarea
                value={config.persona.shortBio}
                onChange={(e) => patchPersona({ shortBio: e.target.value })}
                rows={3}
              />
            </Field>
            <Field label="Positioning" hint="Voice rules injected into the system prompt.">
              <Textarea
                value={config.persona.positioning}
                onChange={(e) => patchPersona({ positioning: e.target.value })}
                rows={4}
              />
            </Field>
            <Field label="Greeting" hint="First message shown in the chat.">
              <Textarea
                value={config.persona.greeting}
                onChange={(e) => patchPersona({ greeting: e.target.value })}
                rows={2}
              />
            </Field>
          </div>
        </CollapsibleSection>

        <CollapsibleSection
          title="Guardrails"
          description="Hard rules the twin must follow. One per line."
        >
          <div className="space-y-3">
            {config.persona.guardrails.map((rule, i) => (
              <div key={i} className="flex gap-2">
                <Input
                  value={rule}
                  onChange={(e) => {
                    const next = [...config.persona.guardrails];
                    next[i] = e.target.value;
                    setGuardrails(next);
                  }}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Remove guardrail"
                  onClick={() => setGuardrails(config.persona.guardrails.filter((_, j) => j !== i))}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setGuardrails([...config.persona.guardrails, ""])}
            >
              <Plus className="h-4 w-4" /> Add guardrail
            </Button>
          </div>
        </CollapsibleSection>

        <CollapsibleSection title="Site" description="Name, description, and social links.">
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Site name">
                <Input value={config.site.name} onChange={(e) => patchSite({ name: e.target.value })} />
              </Field>
              <Field label="Tagline">
                <Input value={config.site.tagline} onChange={(e) => patchSite({ tagline: e.target.value })} />
              </Field>
            </div>
            <Field label="Description" hint="Used for SEO and link previews.">
              <Input
                value={config.site.description}
                onChange={(e) => patchSite({ description: e.target.value })}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="GitHub">
                <Input
                  value={config.site.social.github ?? ""}
                  onChange={(e) => patchSocial({ github: e.target.value || undefined })}
                  placeholder="https://github.com/you"
                />
              </Field>
              <Field label="LinkedIn">
                <Input
                  value={config.site.social.linkedin ?? ""}
                  onChange={(e) => patchSocial({ linkedin: e.target.value || undefined })}
                  placeholder="https://linkedin.com/in/you"
                />
              </Field>
              <Field label="X / Twitter">
                <Input
                  value={config.site.social.x ?? ""}
                  onChange={(e) => patchSocial({ x: e.target.value || undefined })}
                  placeholder="https://x.com/you"
                />
              </Field>
              <Field label="Email">
                <Input
                  value={config.site.social.email ?? ""}
                  onChange={(e) => patchSocial({ email: e.target.value || undefined })}
                  placeholder="you@example.com"
                />
              </Field>
            </div>
          </div>
        </CollapsibleSection>
      </div>

      <SaveBar state={state} error={error} onSave={() => void save()} />
    </>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
