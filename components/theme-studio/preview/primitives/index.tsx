/**
 * Preview-only UI primitives. These mirror the shadcn surface but are styled
 * with pure CSS variables — no `dark:` Tailwind variants — so they render
 * against the preview wrapper's locally-scoped `:root` cascade rather than
 * inheriting the site's mode.
 *
 * Intentionally small: enough surface to compose convincing preview blocks
 * (cards, dashboards, palettes), not a second component library.
 */
import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/utils";

export function PreviewCard({ className, style, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 rounded-[var(--radius)] border bg-[var(--card)] p-5 text-[var(--card-foreground)]",
        className,
      )}
      style={{
        borderColor: "var(--border)",
        // Read --shadow-sm directly so the studio's shadow intensity preset
        // actually drives card elevation in the preview.
        boxShadow: "var(--shadow-sm, 0 1px 2px 0 rgb(0 0 0 / 0.05))",
        ...style,
      }}
      {...props}
    />
  );
}

export function PreviewCardHeader({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex flex-col gap-1.5", className)} {...props} />;
}

export function PreviewCardTitle({ className, ...props }: ComponentProps<"h3">) {
  return (
    <h3
      className={cn(
        "text-sm font-medium leading-none text-[var(--card-foreground)]",
        className,
      )}
      {...props}
    />
  );
}

export function PreviewCardDescription({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("text-sm text-[var(--muted-foreground)]", className)} {...props} />;
}

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "destructive";
type ButtonSize = "sm" | "md" | "lg";

export function PreviewButton({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  const sizeClass = {
    sm: "h-8 px-3 text-xs",
    md: "h-9 px-4 text-sm",
    lg: "h-10 px-5 text-sm",
  }[size];

  const variantStyles: Record<ButtonVariant, string> = {
    primary: "bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90",
    secondary: "bg-[var(--secondary)] text-[var(--secondary-foreground)] hover:opacity-90",
    outline: "border bg-[var(--background)] text-[var(--foreground)] hover:bg-[var(--muted)]",
    ghost: "bg-transparent text-[var(--foreground)] hover:bg-[var(--muted)]",
    destructive:
      "bg-[var(--destructive)] text-[var(--destructive-foreground)] hover:opacity-90",
  };

  return (
    <button
      type="button"
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-[calc(var(--radius)*0.8)] font-medium transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:opacity-50",
        sizeClass,
        variantStyles[variant],
        className,
      )}
      style={variant === "outline" ? { borderColor: "var(--border)" } : undefined}
      {...props}
    />
  );
}

export function PreviewInput({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "h-9 w-full rounded-[calc(var(--radius)*0.8)] border bg-[var(--background)] px-3 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
        className,
      )}
      style={{ borderColor: "var(--input)" }}
      {...props}
    />
  );
}

export function PreviewLabel({ className, ...props }: ComponentProps<"label">) {
  return (
    <label
      className={cn("text-sm font-medium text-[var(--foreground)]", className)}
      {...props}
    />
  );
}

export function PreviewBadge({
  children,
  variant = "default",
  className,
}: {
  children: ReactNode;
  variant?: "default" | "secondary" | "outline" | "destructive";
  className?: string;
}) {
  const styles: Record<NonNullable<typeof variant>, string> = {
    default: "bg-[var(--primary)] text-[var(--primary-foreground)] border-transparent",
    secondary: "bg-[var(--secondary)] text-[var(--secondary-foreground)] border-transparent",
    outline: "bg-transparent text-[var(--foreground)]",
    destructive:
      "bg-[var(--destructive)] text-[var(--destructive-foreground)] border-transparent",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium",
        styles[variant],
        className,
      )}
      style={variant === "outline" ? { borderColor: "var(--border)" } : undefined}
    >
      {children}
    </span>
  );
}

export function PreviewSeparator({ className }: { className?: string }) {
  return (
    <div
      className={cn("h-px w-full", className)}
      style={{ backgroundColor: "var(--border)" }}
    />
  );
}

export function PreviewAvatar({
  initials,
  size = "md",
  className,
}: {
  initials: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const sizeCls = {
    sm: "size-7 text-[10px]",
    md: "size-9 text-xs",
    lg: "size-11 text-sm",
  }[size];
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full font-semibold",
        sizeCls,
        className,
      )}
      style={{ backgroundColor: "var(--muted)", color: "var(--muted-foreground)" }}
    >
      {initials}
    </span>
  );
}
