import Link from "next/link";
import { Github, Linkedin, Mail, Twitter, ArrowRight } from "lucide-react";
import { config } from "@/lib/config";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { ChatSurface } from "@/components/chat/chat-surface";

export default function HomePage() {
  const { site, persona, projects } = config;
  const social = site.social;

  const socialLinks: { href: string; label: string; icon: React.ReactNode }[] = [];
  if (social.github)
    socialLinks.push({ href: social.github, label: "GitHub", icon: <Github className="size-4" /> });
  if (social.linkedin)
    socialLinks.push({
      href: social.linkedin,
      label: "LinkedIn",
      icon: <Linkedin className="size-4" />,
    });
  if (social.x)
    socialLinks.push({ href: social.x, label: "X", icon: <Twitter className="size-4" /> });
  if (social.email)
    socialLinks.push({
      href: `mailto:${social.email}`,
      label: "Email",
      icon: <Mail className="size-4" />,
    });

  const teaserProjects = [...projects]
    .sort((a, b) => (b.year ?? 0) - (a.year ?? 0))
    .slice(0, 3);

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader siteName={site.name} />

      <main className="flex-1">
        {/* Hero + chat */}
        <section className="relative overflow-hidden">
          {/* Subtle gradient accent behind the hero. */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[32rem] bg-gradient-to-b from-primary/[0.07] via-background to-background"
          />
          <div className="mx-auto max-w-5xl px-4 pt-16 sm:px-6 sm:pt-24">
            <div className="mx-auto max-w-2xl text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-3 py-1 text-xs text-muted-foreground">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                {persona.role}
              </span>
              <h1 className="mt-5 text-balance text-4xl font-semibold tracking-tight sm:text-5xl">
                {persona.name}
              </h1>
              <p className="mt-4 text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
                {persona.shortBio}
              </p>

              {socialLinks.length > 0 ? (
                <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                  {socialLinks.map((l) => (
                    <Link
                      key={l.label}
                      href={l.href}
                      target={l.href.startsWith("mailto:") ? undefined : "_blank"}
                      rel="noreferrer noopener"
                      aria-label={l.label}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-sm text-muted-foreground shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
                    >
                      {l.icon}
                      <span className="hidden sm:inline">{l.label}</span>
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>

            {/* The chat is the centrepiece. */}
            <div className="mx-auto mt-12 max-w-2xl">
              <ChatSurface greeting={persona.greeting} personaName={persona.name} />
            </div>
          </div>
        </section>

        {/* Projects teaser */}
        {teaserProjects.length > 0 ? (
          <section className="mx-auto max-w-5xl px-4 pt-20 sm:px-6">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold tracking-tight">Selected work</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  A few things I&apos;ve built.
                </p>
              </div>
              <Link
                href="/projects"
                className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary transition-opacity hover:opacity-80"
              >
                View all
                <ArrowRight className="size-4" />
              </Link>
            </div>
            <ul className="mt-6 grid gap-3 sm:grid-cols-3">
              {teaserProjects.map((p) => (
                <li key={p.slug}>
                  <Link
                    href={`/projects/${p.slug}`}
                    className="group block rounded-xl border border-border bg-card p-4 shadow-sm transition-all hover:border-primary/40 hover:shadow-md"
                  >
                    <h3 className="text-sm font-medium">{p.name}</h3>
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                      {p.description}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <section className="mx-auto max-w-5xl px-4 pt-20 sm:px-6">
            <div className="rounded-xl border border-dashed border-border bg-card/50 p-8 text-center">
              <h2 className="text-lg font-semibold tracking-tight">Projects</h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                Add your work in <code className="rounded bg-muted px-1 py-0.5">twinfolio.json</code>{" "}
                to fill out your portfolio. The chat already works above.
              </p>
              <Link
                href="/projects"
                className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary transition-opacity hover:opacity-80"
              >
                Projects page
                <ArrowRight className="size-4" />
              </Link>
            </div>
          </section>
        )}
      </main>

      <SiteFooter siteName={site.name} poweredBy={site.poweredBy} />
    </div>
  );
}
