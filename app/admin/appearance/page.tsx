import { hasOpenRouter } from "@/lib/ai/openrouter";
import { StudioShell } from "@/components/theme-studio/studio-shell";

/**
 * `/admin/appearance` — the Theme Studio IS the page now (no accordion, no
 * "Open Theme Studio" hop). Full-bleed: AdminShell gives this route a flex-fill
 * <main> below its h-14 header (and lifts the ThemeStudioProvider so the studio
 * controls can live in that one header). The body is the Brand/Generate/Colors
 * editor on the left and a live iframe preview of the real site on the right.
 *
 * Server Component: resolves the AI key-gate (`hasOpenRouter`) and passes only
 * that primitive to the client studio.
 */
export default function AppearancePage() {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <StudioShell hasOpenRouter={hasOpenRouter()} />
    </div>
  );
}
