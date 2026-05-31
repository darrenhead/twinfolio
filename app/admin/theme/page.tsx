import { StudioShell } from "@/components/theme-studio/studio-shell";

export default function AdminThemePage() {
  // Full-bleed: AdminShell already gives /admin/theme a flex-fill <main> below
  // its h-14 header, so the studio just fills that with min-h-0 and owns its
  // own topbar + independent scroll panes.
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <StudioShell />
    </div>
  );
}
