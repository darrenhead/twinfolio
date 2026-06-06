"use client";

import { memo, useMemo, useState, type ComponentProps } from "react";
import type { UIMessage } from "ai";
import { useTranslations } from "next-intl";
import { motion, useReducedMotion } from "motion/react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { HugeiconsIcon } from "@hugeicons/react";
import { CheckmarkCircle01Icon, Copy01Icon } from "@hugeicons/core-free-icons";

import { CitationStrip, extractCitations } from "./citation-strip";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

type MessageProps = {
  message: UIMessage;
};

/**
 * Renders a single message turn.
 *   - User turns: right-aligned neutral pill (bg-muted).
 *   - Assistant turns: left-aligned streamed markdown with a sources strip
 *     and a Copy action below.
 */
export const Message = memo(MessageComponent);

function MessageComponent({ message }: MessageProps) {
  const isUser = message.role === "user";
  const text = extractText(message.parts);
  const prefersReducedMotion = useReducedMotion();

  const citations = useMemo(
    () => (isUser ? [] : extractCitations(message)),
    [message, isUser],
  );

  if (isUser) {
    return (
      <div className="group/message flex w-full justify-end">
        <div className="flex w-full flex-col items-end gap-1">
          <div className="bg-muted text-foreground w-fit max-w-[85%] rounded-3xl px-4 py-2.5 text-[15px] leading-relaxed md:max-w-[75%]">
            <p className="whitespace-pre-wrap">{text}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
      className="group/message flex w-full justify-start"
    >
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        {message.parts.map((part, i) => {
          if (part.type === "text") {
            return <AssistantMarkdown key={i} text={part.text} />;
          }
          return null;
        })}
        <div className="flex items-center gap-2">
          <CopyButton text={text} />
          <CitationStrip citations={citations} />
        </div>
      </div>
    </motion.div>
  );
}

/** Concatenates the text-part contents of a message (preserves markdown). */
function extractText(parts: UIMessage["parts"]): string {
  return parts
    .map((p) => (p.type === "text" ? p.text : ""))
    .filter(Boolean)
    .join("\n\n");
}

/**
 * Assistant text renderer. Wraps react-markdown with prose classes tuned to
 * match the chat surface (tight spacing, foreground text, primary-accented
 * links + inline code). Streaming appends tokens into existing DOM nodes,
 * producing the natural typing effect for free.
 */
function AssistantMarkdown({ text }: { text: string }) {
  return (
    <div
      className={cn(
        "prose prose-sm text-foreground max-w-none text-[15px] leading-7",
        "[&>:last-child]:mb-0",
        "prose-headings:text-foreground prose-headings:font-semibold",
        "prose-headings:mt-6 prose-headings:mb-2 prose-headings:first:mt-0",
        "prose-h1:text-lg prose-h2:text-base prose-h3:text-base",
        "prose-p:my-3 prose-p:leading-7",
        "prose-ul:my-3 prose-ol:my-3 prose-li:my-1 prose-li:leading-7",
        "prose-strong:text-foreground prose-strong:font-semibold",
        "prose-code:bg-muted prose-code:rounded prose-code:px-1 prose-code:py-0.5 prose-code:text-[0.85em] prose-code:before:content-none prose-code:after:content-none",
        "prose-pre:bg-muted prose-pre:text-foreground prose-pre:border prose-pre:border-border/60",
        "prose-blockquote:border-primary prose-blockquote:text-muted-foreground prose-blockquote:not-italic",
        "prose-a:text-primary prose-a:underline-offset-2 hover:prose-a:opacity-80",
        "dark:prose-invert",
      )}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children, ...props }: ComponentProps<"a">) => {
            const isExternal = !!href && /^https?:\/\//.test(href);
            return (
              <a
                href={href}
                target={isExternal ? "_blank" : undefined}
                rel={isExternal ? "noopener noreferrer" : undefined}
                {...props}
              >
                {children}
              </a>
            );
          },
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const t = useTranslations("chat");
  const [copied, setCopied] = useState(false);
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={copied ? t("copy.copied") : t("copy.copy")}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              setCopied(true);
              setTimeout(() => setCopied(false), 1_200);
            } catch {
              /* clipboard blocked — no-op */
            }
          }}
          className="text-muted-foreground hover:bg-muted hover:text-foreground inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors"
        >
          <HugeiconsIcon
            icon={copied ? CheckmarkCircle01Icon : Copy01Icon}
            className="size-3.5"
            strokeWidth={1.5}
          />
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{copied ? t("copy.copied") : t("copy.copy")}</TooltipContent>
    </Tooltip>
  );
}
