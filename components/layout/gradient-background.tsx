import { cn } from "@/lib/utils";

/**
 * Two bloom variants — desktop is centred behind the input (Gemini desktop
 * pattern), mobile is anchored to the bottom of the viewport blooming upward
 * (Gemini mobile pattern). Both fade/scale in with cubic-bezier(0.2, 0, 0, 1).
 *
 * Colours are theme-aware via `--bloom-center` / `--bloom-edge` (desktop)
 * and `--bloom-mobile-center` / `--bloom-mobile-edge` (mobile), all declared
 * in theme.css for both light + dark.
 *
 * Parent must be `relative`; usually `overflow-hidden` so the heavy blur
 * doesn't bleed into the sidebar.
 */
export function GradientBackground({ className }: { className?: string }) {
  return (
    <>
      {/* Desktop bloom — centred, slightly above middle. */}
      <div
        aria-hidden="true"
        className={cn(
          "animate-bloom-in pointer-events-none absolute top-1/2 left-1/2 z-0 mx-auto hidden w-full max-w-[792px] rounded-full blur-[125px] md:block",
          className,
        )}
        style={{
          height: "50%",
          maxHeight: 300,
          background:
            "radial-gradient(ellipse 100% 100% at center 8%, var(--bloom-center) 0%, var(--bloom-edge) 50%)",
        }}
      />

      {/* Mobile bloom — anchored bottom, centred via `inset-x-0 mx-auto`,
          brighter mobile-specific tokens, lighter blur so the colour reads. */}
      <div
        aria-hidden="true"
        className={cn(
          "animate-bloom-in-bottom pointer-events-none absolute inset-x-0 bottom-0 z-0 mx-auto md:hidden",
          className,
        )}
        style={{
          width: "100%",
          maxWidth: 600,
          height: "55vh",
          maxHeight: 460,
          background:
            "radial-gradient(ellipse 100% 100% at center 85%, var(--bloom-mobile-center) 0%, var(--bloom-mobile-edge) 40%, transparent 70%)",
          filter: "blur(60px)",
        }}
      />
    </>
  );
}
