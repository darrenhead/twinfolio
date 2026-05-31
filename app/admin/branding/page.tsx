"use client";

import Link from "next/link";
import { ArrowRight, ImageIcon } from "lucide-react";
import { useConfigEditor, SectionHeader, SaveBar, EditorStatus } from "../_lib";
import type { TwinfolioConfig } from "@/lib/config/schema";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export default function BrandingPage() {
  const { config, setConfig, state, error, save } = useConfigEditor();

  if (!config) {
    return (
      <>
        <SectionHeader title="Branding" />
        <EditorStatus state={state} error={error} />
      </>
    );
  }

  const patchSite = (s: Partial<TwinfolioConfig["site"]>) =>
    setConfig({ ...config, site: { ...config.site, ...s } });

  return (
    <>
      <SectionHeader
        title="Branding"
        description="The name, tagline, and credit badge that frame your site."
      />

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Name &amp; tagline</CardTitle>
            <CardDescription>Shown in the header, page titles, and metadata.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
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
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Logo</CardTitle>
            <CardDescription>Image upload is coming soon.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-start gap-3 rounded-md border border-dashed border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
              <ImageIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                For now, drop a logo file into <code className="font-mono">public/</code> and
                reference it from your header. A built-in uploader is on the roadmap.
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Credit badge</CardTitle>
            <CardDescription>The small &quot;Powered by Twinfolio&quot; mark in the footer.</CardDescription>
          </CardHeader>
          <CardContent>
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
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Colors &amp; type</CardTitle>
            <CardDescription>Fine-tune the whole look in the Theme Studio.</CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/admin/theme"
              className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-input bg-background px-4 text-sm font-medium shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              Open Theme Studio
              <ArrowRight className="h-4 w-4" />
            </Link>
          </CardContent>
        </Card>
      </div>

      <SaveBar state={state} error={error} onSave={() => void save()} />
    </>
  );
}
