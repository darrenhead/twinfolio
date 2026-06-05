import { StudioShell } from "@/components/theme-studio/studio-shell";

export default function AppearanceThemePage() {
  // Full-bleed: AdminShell gives /admin/appearance/theme a flex-fill <main>
  // below its h-14 header, so the studio fills that with min-h-0 and owns its
  // own topbar + independent scroll panes.
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <StudioShell />
    </div>
  );
}
