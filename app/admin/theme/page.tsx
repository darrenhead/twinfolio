import { ThemeStudio } from "@/components/theme-studio";

export default function AdminThemePage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Theme Studio</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Colors, radius, fonts, and shadows with a live preview. Apply to write the token blocks to
          your theme.
        </p>
      </header>
      <ThemeStudio />
    </div>
  );
}
