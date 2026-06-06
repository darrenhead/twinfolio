"use client";

import { Loader2 } from "lucide-react";

import { useConfigEditor } from "@/app/admin/_lib";
import type { TwinfolioConfig } from "@/lib/config/schema";
import { LogoUpload } from "@/components/admin/logo-upload";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

/**
 * "Brand" editor tab — the one config-editing region in the studio (logo +
 * credit badge). Self-contained: owns its own {@link useConfigEditor} and a
 * "Save brand" button, separate from the topbar's theme Save (theme writes
 * app/theme.css; brand writes twinfolio.json). Name/tagline are edited in
 * Identity for now.
 */
export function BrandPanel() {
  const { config, setConfig, state, save } = useConfigEditor();

  if (!config) {
    return (
      <div className="p-4">
        <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
          <Loader2 className="size-3.5 animate-spin" aria-hidden />
          Loading brand…
        </p>
      </div>
    );
  }

  const patchSite = (s: Partial<TwinfolioConfig["site"]>) =>
    setConfig({ ...config, site: { ...config.site, ...s } });
  const saving = state === "saving";

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex flex-col gap-1.5">
        <h3 className="text-foreground/80 text-[11px] font-semibold tracking-wide uppercase">
          Brand basics
        </h3>
        <p className="text-muted-foreground text-[11px] leading-relaxed">
          Your logo and the footer credit badge. Name &amp; tagline live in Identity.
        </p>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs">Logo style</Label>
        <Select
          value={config.site.logoStyle}
          onValueChange={(v) => patchSite({ logoStyle: v as TwinfolioConfig["site"]["logoStyle"] })}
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
        <LogoUpload value={config.site.logo} onChange={(dataUrl) => patchSite({ logo: dataUrl })} />
      ) : config.site.logoStyle === "photo" ? (
        <p className="text-muted-foreground text-[11px]">
          Uses your personal photo from Identity
          {config.persona.avatar ? "." : " — add one in Identity first."}
        </p>
      ) : null}

      <p className="text-muted-foreground text-[11px]">App icons use your logo automatically.</p>

      <div className="flex items-center justify-between gap-3 border-t border-border/60 pt-3">
        <Label htmlFor="brand-poweredby" className="cursor-pointer text-xs">
          Show &quot;Powered by&quot; badge
        </Label>
        <Switch
          id="brand-poweredby"
          checked={config.site.poweredBy}
          onCheckedChange={(v) => patchSite({ poweredBy: v })}
        />
      </div>

      <Button type="button" onClick={() => void save()} disabled={saving} className="mt-1 w-full">
        {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        {state === "saved" ? "Saved ✓" : "Save brand"}
      </Button>
    </div>
  );
}
