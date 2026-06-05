import Link from "next/link";

import { cn } from "@/lib/utils";

/**
 * Thin AI + consent disclaimer under the composer (ChatGPT-style line). Honest
 * to Twinfolio's architecture: it does NOT claim chats are reviewed or used to
 * train models — they aren't (chats stay in the browser; see /privacy). Links to
 * the Terms & Privacy pages so "by chatting you agree" has somewhere to point.
 */
export function ChatDisclaimer({ className }: { className?: string }) {
  return (
    <p
      className={cn(
        "text-muted-foreground/70 px-4 text-center text-[11px] leading-relaxed text-balance",
        className,
      )}
    >
      Responses are AI-generated and may be inaccurate — verify anything important.
      By chatting, you agree to the{" "}
      <Link href="/terms" className="hover:text-foreground underline underline-offset-2">
        Terms
      </Link>{" "}
      &amp;{" "}
      <Link href="/privacy" className="hover:text-foreground underline underline-offset-2">
        Privacy
      </Link>
      .
    </p>
  );
}
