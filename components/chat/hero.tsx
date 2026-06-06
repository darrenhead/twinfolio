import Image from "next/image";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

type HeroProps = {
  /** Persona's full name. First word becomes the greeting ("Hey, I'm {first}."). */
  name: string;
  /** Public path to a square avatar. Empty string → monogram fallback. */
  avatar: string;
  /** Hero subtitle under the title. */
  subtitle: string;
  /** Project mode: a small label above the title (e.g. "Project"). */
  eyebrow?: string;
  /** Project mode: overrides the "Hey, I'm {first}." greeting with this title. */
  title?: string;
  /** Project mode: monogram text for the avatar circle (e.g. project initials). */
  monogram?: string;
};

/** Initials from a name: "Darren Head" → "DH", "Madonna" → "M". */
function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Centered greeting. Avatar above the title for personality (mirrors
 * Gemini's sparkle placement). Falls back to a monogram circle of the
 * persona's initials when no avatar image is configured.
 */
export function Hero({ name, avatar, subtitle, eyebrow, title, monogram }: HeroProps) {
  const t = useTranslations("chat");
  const firstName = name.trim().split(/\s+/)[0] || name;
  const heading = title ?? t("hero.greeting", { name: firstName });
  const circleText = monogram ?? initialsOf(name);
  // Persona mode uses the avatar image when set; project mode always uses a monogram.
  const showAvatar = !title && Boolean(avatar);

  return (
    <div className="flex flex-col items-center gap-4 text-center md:gap-5">
      {showAvatar ? (
        <Image
          src={avatar}
          alt={name}
          width={64}
          height={64}
          priority
          className="ring-border/60 size-12 rounded-full object-cover ring-1 md:size-16"
        />
      ) : (
        <div
          aria-hidden
          className={cn(
            "ring-border/60 bg-primary/10 text-primary flex size-12 items-center justify-center ring-1 md:size-16",
            title ? "rounded-2xl" : "rounded-full",
            "font-heading text-lg font-medium md:text-2xl",
          )}
        >
          {circleText}
        </div>
      )}

      <div className="space-y-2 md:space-y-3">
        {eyebrow ? (
          <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="font-heading text-foreground text-4xl font-medium tracking-tight text-balance sm:text-5xl">
          {heading}
        </h1>
        <p className="text-muted-foreground dark:text-foreground/80 text-base text-balance sm:text-lg md:text-xl">
          {subtitle}
        </p>
      </div>
    </div>
  );
}
