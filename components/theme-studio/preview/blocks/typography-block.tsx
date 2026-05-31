/**
 * "Typography" preview block. Shows the active font stacks against a canonical
 * specimen — display heading, body paragraph, serif, and monospace — so users
 * can spot bad pairings before exporting. Picks up `letter-spacing` from the
 * preview wrapper.
 */
export function TypographyBlock() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-10 p-6">
      <section className="flex flex-col gap-4">
        <span
          className="text-xs font-semibold uppercase tracking-wide"
          style={{ color: "var(--muted-foreground)" }}
        >
          Display — font-sans
        </span>
        <h1
          className="text-5xl font-semibold leading-tight"
          style={{ fontFamily: "var(--font-sans)" }}
        >
          The quick brown fox jumps over the lazy dog.
        </h1>
        <h2
          className="text-3xl font-semibold leading-tight"
          style={{ fontFamily: "var(--font-sans)" }}
        >
          Themes don&apos;t have to be hard.
        </h2>
        <h3 className="text-xl font-semibold" style={{ fontFamily: "var(--font-sans)" }}>
          A small change in the primary token cascades everywhere.
        </h3>
      </section>

      <section className="flex flex-col gap-4">
        <span
          className="text-xs font-semibold uppercase tracking-wide"
          style={{ color: "var(--muted-foreground)" }}
        >
          Body — font-sans
        </span>
        <p className="text-base leading-relaxed" style={{ fontFamily: "var(--font-sans)" }}>
          Design tokens are CSS custom properties named after the role they play
          in the UI, not the value they hold. That lets you change a token once
          and have it ripple through every component that consumes it — buttons,
          cards, charts, focus rings — without touching a single component file.
        </p>
        <p
          className="text-sm"
          style={{ fontFamily: "var(--font-sans)", color: "var(--muted-foreground)" }}
        >
          Muted body text — used for descriptions, helper copy, and metadata.
        </p>
      </section>

      <section className="flex flex-col gap-4">
        <span
          className="text-xs font-semibold uppercase tracking-wide"
          style={{ color: "var(--muted-foreground)" }}
        >
          Serif — font-serif
        </span>
        <p className="text-xl leading-snug" style={{ fontFamily: "var(--font-serif)" }}>
          A well-chosen serif can carry the whole brand. Tail it with a neutral
          sans for the rest of the UI.
        </p>
      </section>

      <section className="flex flex-col gap-4">
        <span
          className="text-xs font-semibold uppercase tracking-wide"
          style={{ color: "var(--muted-foreground)" }}
        >
          Mono — font-mono
        </span>
        <pre
          className="overflow-x-auto rounded-[var(--radius)] p-4 text-xs leading-relaxed"
          style={{
            fontFamily: "var(--font-mono)",
            backgroundColor: "var(--muted)",
            color: "var(--foreground)",
          }}
        >
          {`:root {
  --background: oklch(1 0 0);
  --foreground: oklch(0.147 0.004 49.25);
  --primary:    oklch(0.488 0.243 264.376);
}`}
        </pre>
      </section>
    </div>
  );
}
