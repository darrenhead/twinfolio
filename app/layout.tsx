import type { Metadata } from "next";
import { Geist_Mono, Inter, DM_Sans } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { resolveIconSource } from "@/lib/brand";
import { config } from "@/lib/config";
import { cn } from "@/lib/utils";
import "./globals.css";

// Favicon + apple-touch icon from the brand mark (uploaded logo, else photo).
// Data-URL icons render in modern browsers; null leaves the framework default.
const brandIcon = resolveIconSource(config.site, config.persona);

const dmSansHeading = DM_Sans({ subsets: ["latin"], variable: "--font-heading", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const fontMono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  title: {
    default: `${config.persona.name} — ${config.persona.role}`,
    template: `%s · ${config.site.name}`,
  },
  description: config.site.description,
  metadataBase: new URL(config.site.url),
  ...(brandIcon ? { icons: { icon: brandIcon, apple: brandIcon } } : {}),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn("antialiased", fontMono.variable, inter.variable, dmSansHeading.variable, "font-sans")}
    >
      <body className="bg-background text-foreground min-h-dvh">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <TooltipProvider delayDuration={150}>{children}</TooltipProvider>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
