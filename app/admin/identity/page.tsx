"use client";

import { Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useConfigEditor, SectionHeader, SaveBar, EditorStatus } from "../_lib";
import type { TwinfolioConfig } from "@/lib/config/schema";
import { AvatarUpload } from "@/components/onboarding/avatar-upload";
import { CollapsibleSection } from "@/components/admin/collapsible-section";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export default function IdentityPage() {
  const t = useTranslations("adminIdentity");
  // Used as ghost previews of the auto-translated defaults for the hero
  // subtitle + composer placeholder (shown when the owner leaves them blank).
  const tChat = useTranslations("chat");
  const tHome = useTranslations("home");
  const { config, setConfig, state, error, save, publishes } = useConfigEditor();

  if (!config) {
    return (
      <>
        <SectionHeader title={t("title")} />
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
        title={t("title")}
        description={t("description")}
      />

      <div className="space-y-6">
        <CollapsibleSection title={t("persona.title")} description={t("persona.description")} defaultOpen>
          <div className="space-y-4">
            <AvatarUpload
              name={config.persona.name}
              value={config.persona.avatar}
              onChange={(dataUrl) => patchPersona({ avatar: dataUrl })}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("persona.nameLabel")}>
                <Input
                  value={config.persona.name}
                  onChange={(e) => patchPersona({ name: e.target.value })}
                  placeholder={t("persona.namePlaceholder")}
                />
              </Field>
              <Field label={t("persona.roleLabel")}>
                <Input
                  value={config.persona.role}
                  onChange={(e) => patchPersona({ role: e.target.value })}
                  placeholder={t("persona.rolePlaceholder")}
                />
              </Field>
            </div>
            <Field label={t("persona.shortBioLabel")} hint={t("persona.shortBioHint")}>
              <Textarea
                value={config.persona.shortBio}
                onChange={(e) => patchPersona({ shortBio: e.target.value })}
                rows={3}
              />
            </Field>
            <Field label={t("persona.positioningLabel")} hint={t("persona.positioningHint")}>
              <Textarea
                value={config.persona.positioning}
                onChange={(e) => patchPersona({ positioning: e.target.value })}
                rows={4}
              />
            </Field>
            <Field label={t("persona.greetingLabel")} hint={t("persona.greetingHint")}>
              <Textarea
                value={config.persona.greeting}
                onChange={(e) => patchPersona({ greeting: e.target.value })}
                rows={2}
              />
            </Field>
            <Field label={t("persona.heroSubtitleLabel")} hint={t("persona.heroSubtitleHint")}>
              <Textarea
                value={config.persona.heroSubtitle}
                onChange={(e) => patchPersona({ heroSubtitle: e.target.value })}
                placeholder={tHome("defaultHeroSubtitle")}
                rows={2}
              />
            </Field>
            <Field
              label={t("persona.composerPlaceholderLabel")}
              hint={t("persona.composerPlaceholderHint")}
            >
              <Input
                value={config.persona.composerPlaceholder}
                onChange={(e) => patchPersona({ composerPlaceholder: e.target.value })}
                placeholder={tChat("composer.placeholder")}
              />
            </Field>
          </div>
        </CollapsibleSection>

        <CollapsibleSection
          title={t("guardrails.title")}
          description={t("guardrails.description")}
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
                  aria-label={t("guardrails.remove")}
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
              <Plus className="h-4 w-4" /> {t("guardrails.add")}
            </Button>
          </div>
        </CollapsibleSection>

        <CollapsibleSection title={t("site.title")} description={t("site.description")}>
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("site.nameLabel")}>
                <Input value={config.site.name} onChange={(e) => patchSite({ name: e.target.value })} />
              </Field>
              <Field label={t("site.taglineLabel")}>
                <Input value={config.site.tagline} onChange={(e) => patchSite({ tagline: e.target.value })} />
              </Field>
            </div>
            <Field label={t("site.descriptionLabel")} hint={t("site.descriptionHint")}>
              <Input
                value={config.site.description}
                onChange={(e) => patchSite({ description: e.target.value })}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("site.githubLabel")}>
                <Input
                  value={config.site.social.github ?? ""}
                  onChange={(e) => patchSocial({ github: e.target.value || undefined })}
                  placeholder="https://github.com/you"
                />
              </Field>
              <Field label={t("site.linkedinLabel")}>
                <Input
                  value={config.site.social.linkedin ?? ""}
                  onChange={(e) => patchSocial({ linkedin: e.target.value || undefined })}
                  placeholder="https://linkedin.com/in/you"
                />
              </Field>
              <Field label={t("site.xLabel")}>
                <Input
                  value={config.site.social.x ?? ""}
                  onChange={(e) => patchSocial({ x: e.target.value || undefined })}
                  placeholder="https://x.com/you"
                />
              </Field>
              <Field label={t("site.emailLabel")}>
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

      <SaveBar state={state} error={error} onSave={() => void save()} publishes={publishes} />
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
