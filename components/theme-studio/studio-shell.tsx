"use client";

import { useState } from "react";
import { Eye, Settings2, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useThemeStudio, type PreviewBlock } from "@/components/theme-studio/theme-context";
import { BrandPanel } from "@/components/theme-studio/brand-panel";
import { A11yPanel } from "@/components/theme-studio/panels/a11y-panel";
import { ColorsPanel } from "@/components/theme-studio/panels/colors-panel";
import { GeneratePanel } from "@/components/theme-studio/panels/generate-panel";
import { OtherPanel } from "@/components/theme-studio/panels/other-panel";
import { TypographyPanel } from "@/components/theme-studio/panels/typography-panel";
import { PreviewFrame } from "@/components/theme-studio/preview/preview-frame";
import { SitePreview } from "@/components/theme-studio/preview/site-preview";
import { CardsBlock } from "@/components/theme-studio/preview/blocks/cards-block";
import { DashboardBlock } from "@/components/theme-studio/preview/blocks/dashboard-block";
import { PaletteBlock } from "@/components/theme-studio/preview/blocks/palette-block";
import { TypographyBlock } from "@/components/theme-studio/preview/blocks/typography-block";
import { cn } from "@/lib/utils";

type EditorTab = "generate" | "brand" | "colors" | "typography" | "other" | "a11y";

export type StudioShellProps = {
  /** OpenRouter key present → AI theme generation is available. */
  hasOpenRouter: boolean;
};

/**
 * TweakCN-style two-pane Theme Studio — and, since the redesign, the whole of
 * the /admin/appearance page (no separate route, no accordion to expand).
 *
 *   - The studio controls (presets + mode/a11y/randomize/copy/save) live in the
 *     admin header — see StudioHeaderControls/Actions — so there's one toolbar.
 *   - LEFT: a compact Brand panel (logo + badge) above a tabbed editor
 *     (Generate / Colors / Typography / Other / A11y)
 *   - RIGHT: a live preview of the owner's REAL chat experience, themed live,
 *     with a block switcher (Site / Palette / Cards / Dashboard / Typography)
 *
 * Fills the height handed to it (full-bleed admin <main>), each pane scrolls
 * independently. Mobile flips between Controls and Preview.
 */
export function StudioShell({ hasOpenRouter }: StudioShellProps) {
  // The ThemeStudioProvider is lifted into AdminShell for /admin/appearance, so
  // the header controls and this body share one state. The body just consumes it.
  return <StudioShellInner hasOpenRouter={hasOpenRouter} />;
}

function StudioShellInner({ hasOpenRouter }: StudioShellProps) {
  const t = useTranslations("themeStudio");
  const { previewBlock, setPreviewBlock } = useThemeStudio();
  // Lead with Generate when the owner can actually use it; otherwise the
  // manual palette is the most useful landing tab.
  const [editorTab, setEditorTab] = useState<EditorTab>(hasOpenRouter ? "generate" : "colors");
  const [mobilePane, setMobilePane] = useState<"controls" | "preview">("preview");

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden border-t border-border bg-card">
      {/* Mobile-only segmented control: flip between editor + preview. */}
      <div className="sticky top-0 z-10 border-b border-border bg-background px-3 py-2 lg:hidden">
        <Tabs value={mobilePane} onValueChange={(v) => setMobilePane(v as "controls" | "preview")}>
          <TabsList className="w-full bg-muted/60">
            <TabsTrigger value="controls" className="flex-1 gap-1.5">
              <Settings2 className="size-4" />
              {t("tabControls")}
            </TabsTrigger>
            <TabsTrigger value="preview" className="flex-1 gap-1.5">
              <Eye className="size-4" />
              {t("tabPreview")}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[400px_1fr]">
        {/* Editor side: a single tabbed column. Brand is a tab (not a fixed
            panel) to reclaim vertical space. TabsContent owns the scroll. */}
        <Tabs
          value={editorTab}
          onValueChange={(v) => setEditorTab(v as EditorTab)}
          className={cn(
            "min-h-0 flex-col gap-0 overflow-hidden border-b border-border bg-background lg:flex lg:border-e lg:border-b-0",
            mobilePane === "controls" ? "flex" : "hidden",
          )}
        >
          <div className="flex overflow-x-auto border-b border-border px-3 py-2">
            <TabsList className="bg-muted/60">
              <TabsTrigger value="generate" className="gap-1.5">
                <Sparkles className="size-3.5" />
                {t("tabGenerate")}
              </TabsTrigger>
              <TabsTrigger value="brand">{t("tabBrand")}</TabsTrigger>
              <TabsTrigger value="colors">{t("tabColors")}</TabsTrigger>
              <TabsTrigger value="typography">{t("tabType")}</TabsTrigger>
              <TabsTrigger value="other">{t("tabOther")}</TabsTrigger>
              <TabsTrigger value="a11y">{t("tabA11y")}</TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="generate" className="m-0 min-h-0 flex-1 overflow-y-auto">
            <GeneratePanel hasOpenRouter={hasOpenRouter} />
          </TabsContent>
          <TabsContent value="brand" className="m-0 min-h-0 flex-1 overflow-y-auto">
            <BrandPanel />
          </TabsContent>
          <TabsContent value="colors" className="m-0 min-h-0 flex-1 overflow-y-auto">
            <ColorsPanel />
          </TabsContent>
          <TabsContent value="typography" className="m-0 min-h-0 flex-1 overflow-y-auto">
            <TypographyPanel />
          </TabsContent>
          <TabsContent value="other" className="m-0 min-h-0 flex-1 overflow-y-auto">
            <OtherPanel />
          </TabsContent>
          <TabsContent value="a11y" className="m-0 min-h-0 flex-1 overflow-y-auto">
            <A11yPanel />
          </TabsContent>
        </Tabs>

        {/* Preview side. PreviewFrame is the CSS-var scope + scroll container. */}
        <Tabs
          value={previewBlock}
          onValueChange={(v) => setPreviewBlock(v as PreviewBlock)}
          className={cn(
            "min-h-0 flex-col gap-0 overflow-hidden bg-muted/40 lg:flex",
            mobilePane === "preview" ? "flex" : "hidden",
          )}
        >
          <div className="flex overflow-x-auto border-b border-border px-3 py-2">
            <TabsList className="bg-muted/60">
              <TabsTrigger value="site">{t("previewSite")}</TabsTrigger>
              <TabsTrigger value="palette">{t("previewPalette")}</TabsTrigger>
              <TabsTrigger value="cards">{t("previewCards")}</TabsTrigger>
              <TabsTrigger value="dashboard">{t("previewDashboard")}</TabsTrigger>
              <TabsTrigger value="typography">{t("previewTypography")}</TabsTrigger>
            </TabsList>
          </div>
          {/* "Site" is a live iframe of the real public site (self-themed via
              postMessage), so it bypasses the CSS-var PreviewFrame the abstract
              blocks use. */}
          {previewBlock === "site" ? (
            <div className="bg-background min-h-0 flex-1 overflow-hidden">
              <SitePreview />
            </div>
          ) : (
            <PreviewFrame className="min-h-0 flex-1 overflow-auto">
              {previewBlock === "palette" ? <PaletteBlock /> : null}
              {previewBlock === "cards" ? <CardsBlock /> : null}
              {previewBlock === "dashboard" ? <DashboardBlock /> : null}
              {previewBlock === "typography" ? <TypographyBlock /> : null}
            </PreviewFrame>
          )}
        </Tabs>
      </div>
    </div>
  );
}
