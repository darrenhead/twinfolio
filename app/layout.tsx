import type { Metadata } from "next";
import { Geist_Mono, Inter, DM_Sans } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { ThemeProvider } from "@/components/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { resolveIconSource } from "@/lib/brand";
import { config } from "@/lib/config";
import { localeDir } from "@/lib/i18n/config";
import { scriptFontFamily, scriptFontVariables } from "@/lib/i18n/fonts";
import { cn } from "@/lib/utils";
import "./globals.css";
import "flag-icons/css/flag-icons.min.css";

const dmSansHeading = DM_Sans({ subsets: ["latin"], variable: "--font-heading", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const fontMono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

/** A valid metadataBase even when site.url is blank/invalid — first-run configs
 *  and the zero-config degrade path must never crash the root layout. */
function safeMetadataBase(url: string): URL {
  try {
    return new URL(url);
  } catch {
    return new URL("http://localhost:3000");
  }
}

// Computed per-request (not a static `export const metadata`) so that in dev the
// config Proxy re-reads twinfolio.json — after onboarding/admin saves the title,
// description and favicon reflect the owner's identity with no server restart.
export async function generateMetadata(): Promise<Metadata> {
  // Favicon + apple-touch icon from the brand mark (uploaded logo, else photo).
  // Data-URL icons render in modern browsers; null leaves the framework default.
  const brandIcon = resolveIconSource(config.site, config.persona);
  return {
    title: {
      default: `${config.persona.name} — ${config.persona.role}`,
      template: `%s · ${config.site.name}`,
    },
    description: config.site.description,
    metadataBase: safeMetadataBase(config.site.url),
    ...(brandIcon ? { icons: { icon: brandIcon, apple: brandIcon } } : {}),
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Active locale (from the NEXT_LOCALE cookie / Accept-Language) + its messages,
  // resolved in i18n/request.ts. Passed to the client provider so `useTranslations`
  // works everywhere; `lang`/`dir` reflect the chosen language.
  const locale = await getLocale();
  const messages = await getMessages();
  // Non-Latin locales prepend a script-appropriate font (loaded on demand).
  const fontFamily = scriptFontFamily(locale);

  return (
    <html
      lang={locale}
      dir={localeDir(locale)}
      suppressHydrationWarning
      className={cn(
        "antialiased",
        fontMono.variable,
        inter.variable,
        dmSansHeading.variable,
        scriptFontVariables,
        "font-sans",
      )}
    >
      <body
        className="bg-background text-foreground min-h-dvh"
        style={fontFamily ? { fontFamily } : undefined}
      >
        <NextIntlClientProvider locale={locale} messages={messages}>
          <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
            <TooltipProvider delayDuration={150}>{children}</TooltipProvider>
            <Toaster />
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
