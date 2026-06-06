import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { HugeiconsIcon } from "@hugeicons/react";
import type { IconSvgElement } from "@hugeicons/react";
import {
  Mail01Icon,
  GithubIcon,
  Linkedin01Icon,
  NewTwitterIcon,
  ArrowUpRight01Icon,
} from "@hugeicons/core-free-icons";

import { config } from "@/lib/config";

export const metadata: Metadata = {
  title: "Contact",
  description: "Get in touch — email and social links.",
};

type Channel = {
  key: string;
  label: string;
  value: string;
  href: string;
  icon: IconSvgElement;
  /** Email opens in the same tab; external profiles open in a new tab. */
  external: boolean;
};

/**
 * `/contact` — simple contact surface built from `config.site.social`.
 *
 * Each populated channel renders a stretched-link card; empty fields are
 * skipped so the page degrades cleanly when social links aren't set.
 */
export default function ContactPage() {
  const t = useTranslations("contact");
  const { social } = config.site;
  const { name } = config.persona;

  const channels: Channel[] = [];
  if (social.email) {
    channels.push({
      key: "email",
      label: t("channels.email"),
      value: social.email,
      href: social.email.startsWith("mailto:")
        ? social.email
        : `mailto:${social.email}`,
      icon: Mail01Icon,
      external: false,
    });
  }
  if (social.github) {
    channels.push({
      key: "github",
      label: t("channels.github"),
      value: handleFromUrl(social.github),
      href: social.github,
      icon: GithubIcon,
      external: true,
    });
  }
  if (social.linkedin) {
    channels.push({
      key: "linkedin",
      label: t("channels.linkedin"),
      value: handleFromUrl(social.linkedin),
      href: social.linkedin,
      icon: Linkedin01Icon,
      external: true,
    });
  }
  if (social.x) {
    channels.push({
      key: "x",
      label: t("channels.x"),
      value: handleFromUrl(social.x),
      href: social.x,
      icon: NewTwitterIcon,
      external: true,
    });
  }

  return (
    <main className="relative mx-auto flex w-full max-w-3xl flex-1 flex-col gap-12 px-4 py-10 sm:px-6 sm:py-16">
      <header className="flex flex-col gap-4">
        <h1 className="font-heading text-4xl font-semibold tracking-tight sm:text-5xl">
          {t("heading")}
        </h1>
        <p className="text-muted-foreground max-w-2xl text-base sm:text-lg">
          {t("description", { name: name || t("nameFallback") })}
        </p>
      </header>

      {channels.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          {t.rich("emptyState.body", {
            code: (chunks) => (
              <code
                dir="ltr"
                className="bg-muted rounded px-1 py-0.5 font-mono text-[0.85em]"
              >
                {chunks}
              </code>
            ),
          })}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {channels.map((channel) => (
            <li key={channel.key} className="flex">
              <ContactCard channel={channel} />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

function ContactCard({ channel }: { channel: Channel }) {
  const t = useTranslations("contact");
  const { label, value, href, icon, external } = channel;
  const linkProps = external
    ? { target: "_blank", rel: "noopener noreferrer" as const }
    : {};

  return (
    <article className="group border-border bg-card hover:border-foreground/20 focus-within:border-foreground/20 relative flex w-full items-center gap-4 rounded-xl border p-4 transition-colors">
      <a
        href={href}
        aria-label={t("cardAriaLabel", { label, value })}
        className="focus-visible:outline-ring/40 absolute inset-0 z-0 rounded-xl focus-visible:outline-2"
        {...linkProps}
      />
      <span className="bg-primary/10 text-primary ring-primary/15 flex size-10 shrink-0 items-center justify-center rounded-lg ring-1">
        <HugeiconsIcon icon={icon} className="size-5" strokeWidth={1.5} />
      </span>
      <div className="flex min-w-0 flex-col">
        <span className="text-muted-foreground text-xs">{label}</span>
        {/* Email/handles/URLs are not translatable content — keep them LTR and
            start-aligned so they read correctly even in an RTL document. */}
        <span
          dir="ltr"
          className="text-foreground truncate text-start text-sm font-medium"
        >
          {value}
        </span>
      </div>
      <HugeiconsIcon
        icon={ArrowUpRight01Icon}
        strokeWidth={1.75}
        aria-hidden
        className="text-muted-foreground/60 group-hover:text-foreground ms-auto size-4 shrink-0 transition-colors rtl:-scale-x-100"
      />
    </article>
  );
}

/** Best-effort display handle from a profile URL (e.g. github.com/foo → foo). */
function handleFromUrl(url: string): string {
  try {
    const u = new URL(url);
    const path = u.pathname.replace(/\/+$/, "").replace(/^\/+/, "");
    return path ? `${u.hostname.replace(/^www\./, "")}/${path}` : u.hostname;
  } catch {
    return url;
  }
}
