"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useConfigEditor, SectionHeader, SaveBar, EditorStatus } from "../_lib";
import type { TwinfolioConfig } from "@/lib/config/schema";
import { LogoUpload } from "@/components/admin/logo-upload";
import { CollapsibleSection } from "@/components/admin/collapsible-section";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

export default function AppearancePage() {
  const { config, setConfig, state, error, save } = useConfigEditor();

  if (!config) {
    return (
      <>
        <SectionHeader title="Appearance" />
        <EditorStatus state={state} error={error} />
      </>
    );
  }

  const patchSite = (s: Partial<TwinfolioConfig["site"]>) =>
    setConfig({ ...config, site: { ...config.site, ...s } });

  return (
    <>
      <SectionHeader
        title="Appearance"
        description="The name, logo, and credit badge that frame your site — plus the full Theme Studio."
      />

      <div className="space-y-6">
        <CollapsibleSection
          title="Name & tagline"
          description="Shown in the header, page titles, and metadata."
          defaultOpen
        >
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Site name</Label>
              <Input value={config.site.name} onChange={(e) => patchSite({ name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Tagline</Label>
              <Input value={config.site.tagline} onChange={(e) => patchSite({ tagline: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input
                value={config.site.description}
                onChange={(e) => patchSite({ description: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">Used for SEO and link previews.</p>
            </div>
          </div>
        </CollapsibleSection>

        <CollapsibleSection
          title="Logo"
          description="What shows in the header and sidebar — and the favicon."
        >
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Logo style</Label>
              <Select
                value={config.site.logoStyle}
                onValueChange={(v) =>
                  patchSite({ logoStyle: v as TwinfolioConfig["site"]["logoStyle"] })
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="wordmark">Site name (text)</SelectItem>
                  <SelectItem value="upload">Upload a logo</SelectItem>
                  <SelectItem value="photo">Reuse my personal photo</SelectItem>
                  <SelectItem value="monogram">Monogram (my initials)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {config.site.logoStyle === "upload" ? (
              <LogoUpload
                value={config.site.logo}
                onChange={(dataUrl) => patchSite({ logo: dataUrl })}
              />
            ) : config.site.logoStyle === "photo" ? (
              <p className="text-muted-foreground text-sm">
                Uses your personal photo from Identity
                {config.persona.avatar ? "." : " — add one in Identity first."}
              </p>
            ) : config.site.logoStyle === "monogram" ? (
              <p className="text-muted-foreground text-sm">
                Shows your initials on your brand color.
              </p>
            ) : (
              <p className="text-muted-foreground text-sm">Shows your site name as text.</p>
            )}
          </div>
        </CollapsibleSection>

        <CollapsibleSection
          title="Credit badge"
          description={'The small "Powered by Twinfolio" mark in the footer.'}
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <Label htmlFor="poweredBy">Show &quot;Powered by&quot; badge</Label>
              <p className="text-xs text-muted-foreground">A nice nod to the open-source template.</p>
            </div>
            <Switch
              id="poweredBy"
              checked={config.site.poweredBy}
              onCheckedChange={(v) => patchSite({ poweredBy: v })}
            />
          </div>
        </CollapsibleSection>

        <CollapsibleSection
          title="Colors & type"
          description="Fine-tune the whole look — palette, fonts, radius, shadows — in the Theme Studio."
        >
          <Link
            href="/admin/appearance/theme"
            className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-input bg-background px-4 text-sm font-medium shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            Open Theme Studio
            <ArrowRight className="h-4 w-4" />
          </Link>
        </CollapsibleSection>
      </div>

      <SaveBar state={state} error={error} onSave={() => void save()} />
    </>
  );
}
