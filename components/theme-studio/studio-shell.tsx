"use client";

import { useState } from "react";
import { Eye, Settings2 } from "lucide-react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ThemeStudioProvider,
  useThemeStudio,
  type PreviewBlock,
} from "@/components/theme-studio/theme-context";
import { StudioTopbar } from "@/components/theme-studio/studio-topbar";
import { A11yPanel } from "@/components/theme-studio/panels/a11y-panel";
import { ColorsPanel } from "@/components/theme-studio/panels/colors-panel";
import { GeneratePanel } from "@/components/theme-studio/panels/generate-panel";
import { OtherPanel } from "@/components/theme-studio/panels/other-panel";
import { TypographyPanel } from "@/components/theme-studio/panels/typography-panel";
import { PreviewFrame } from "@/components/theme-studio/preview/preview-frame";
import { SiteBlock } from "@/components/theme-studio/preview/blocks/site-block";
import { CardsBlock } from "@/components/theme-studio/preview/blocks/cards-block";
import { DashboardBlock } from "@/components/theme-studio/preview/blocks/dashboard-block";
import { PaletteBlock } from "@/components/theme-studio/preview/blocks/palette-block";
import { TypographyBlock } from "@/components/theme-studio/preview/blocks/typography-block";
import { cn } from "@/lib/utils";

type EditorTab = "colors" | "typography" | "other" | "generate" | "a11y";

/**
 * TweakCN-style two-pane Theme Studio.
 *
 *   - Topbar across the top (mode, presets, randomize, a11y chip, copy, save)
 *   - LEFT: tabbed editor (Colors / Typography / Other / Generate / A11y)
 *   - RIGHT: live preview canvas with a block switcher
 *     (Palette / Cards / Dashboard / Typography)
 *
 * Fills the height handed to it (h-[calc(100dvh-3.5rem)] on the admin page),
 * each pane scrolls independently. Mobile flips between Controls and Preview.
 */
export function StudioShell() {
  return (
    <ThemeStudioProvider>
      <StudioShellInner />
    </ThemeStudioProvider>
  );
}

function StudioShellInner() {
  const { previewBlock, setPreviewBlock } = useThemeStudio();
  const [editorTab, setEditorTab] = useState<EditorTab>("colors");
  const [mobilePane, setMobilePane] = useState<"controls" | "preview">("preview");

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <StudioTopbar onJumpToA11y={() => setEditorTab("a11y")} />

      {/* Mobile-only segmented control: flip between editor + preview. */}
      <div className="sticky top-0 z-10 border-b border-border bg-background px-3 py-2 lg:hidden">
        <Tabs value={mobilePane} onValueChange={(v) => setMobilePane(v as "controls" | "preview")}>
          <TabsList className="w-full bg-muted/60">
            <TabsTrigger value="controls" className="flex-1 gap-1.5">
              <Settings2 className="size-4" />
              Controls
            </TabsTrigger>
            <TabsTrigger value="preview" className="flex-1 gap-1.5">
              <Eye className="size-4" />
              Preview
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[400px_1fr]">
        {/* Editor side. TabsContent owns the scroll so the box stays constrained. */}
        <Tabs
          value={editorTab}
          onValueChange={(v) => setEditorTab(v as EditorTab)}
          className={cn(
            "min-h-0 flex-col gap-0 overflow-hidden border-b border-border bg-background lg:flex lg:border-r lg:border-b-0",
            mobilePane === "controls" ? "flex" : "hidden",
          )}
        >
          <div className="flex overflow-x-auto border-b border-border px-3 py-2">
            <TabsList className="bg-muted/60">
              <TabsTrigger value="colors">Colors</TabsTrigger>
              <TabsTrigger value="typography">Type</TabsTrigger>
              <TabsTrigger value="other">Other</TabsTrigger>
              <TabsTrigger value="generate">Generate</TabsTrigger>
              <TabsTrigger value="a11y">A11y</TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="colors" className="m-0 min-h-0 flex-1 overflow-y-auto">
            <ColorsPanel />
          </TabsContent>
          <TabsContent value="typography" className="m-0 min-h-0 flex-1 overflow-y-auto">
            <TypographyPanel />
          </TabsContent>
          <TabsContent value="other" className="m-0 min-h-0 flex-1 overflow-y-auto">
            <OtherPanel />
          </TabsContent>
          <TabsContent value="generate" className="m-0 min-h-0 flex-1 overflow-y-auto">
            <GeneratePanel />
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
              <TabsTrigger value="site">Site</TabsTrigger>
              <TabsTrigger value="palette">Palette</TabsTrigger>
              <TabsTrigger value="cards">Cards</TabsTrigger>
              <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
              <TabsTrigger value="typography">Typography</TabsTrigger>
            </TabsList>
          </div>
          <PreviewFrame className="min-h-0 flex-1 overflow-auto">
            <TabsContent value="site" className="m-0">
              <SiteBlock />
            </TabsContent>
            <TabsContent value="palette" className="m-0">
              <PaletteBlock />
            </TabsContent>
            <TabsContent value="cards" className="m-0">
              <CardsBlock />
            </TabsContent>
            <TabsContent value="dashboard" className="m-0">
              <DashboardBlock />
            </TabsContent>
            <TabsContent value="typography" className="m-0">
              <TypographyBlock />
            </TabsContent>
          </PreviewFrame>
        </Tabs>
      </div>
    </div>
  );
}
