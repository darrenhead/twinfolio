"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  ArrowUp02Icon,
  Mic02Icon,
  StopCircleIcon,
  StopIcon,
} from "@hugeicons/core-free-icons";

import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { useRipple } from "@/hooks/use-ripple";
import { cn } from "@/lib/utils";

export type ComposerStatus = "submitted" | "streaming" | "ready" | "error";

type ComposerProps = {
  placeholder?: string;
  onSend: (text: string) => void;
  /** Disable the input + send (e.g. while a turn is in flight and not stoppable). */
  disabled?: boolean;
  /** AI SDK chat status. Drives the in-composer stop affordance. */
  status?: ComposerStatus;
  /** Called when the visitor taps the in-composer stop button while streaming. */
  onStop?: () => void;
  /** Focus the textarea on mount (empty-state hero variant). */
  autoFocus?: boolean;
};

const MAX_TEXTAREA_HEIGHT = 200;
// Single-line height = text line-height (~27px) + py-2.5 (20px) ≈ 47px.
// Anything over ~50px means content has wrapped to a second line.
const MULTILINE_THRESHOLD = 50;

/**
 * Rounded pill composer (Gemini/Claude style). Single-line collapses to a
 * full pill with `[+] [textarea] [mic / send]` in one row; multi-line stacks
 * the textarea on top with a bottom toolbar row.
 *
 * Simplified from darrenhead's chat-input: no attachments, no real speech
 * recognition (the mic only toggles a visual `.listening-ring` flair), no
 * AI typeahead, no tool selection. The pill shape, the +/mic/send layout,
 * the focus ring, and the rounded-[28px] styling are preserved.
 */
export function Composer({
  placeholder,
  onSend,
  disabled = false,
  status = "ready",
  onStop,
  autoFocus,
}: ComposerProps) {
  const t = useTranslations("chat");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const ripple = useRipple();
  const [value, setValue] = useState("");
  const [isMultiLine, setIsMultiLine] = useState(false);
  // Mic toggles this purely for the visual listening-ring pulse — there is
  // no real Web Speech wiring in the template.
  const [listening, setListening] = useState(false);

  const isStreaming = status === "streaming" || status === "submitted";

  // Auto-grow the textarea + detect wrapping for the stacked layout flip.
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const scrollHeight = el.scrollHeight;
    el.style.height = `${Math.min(scrollHeight, MAX_TEXTAREA_HEIGHT)}px`;
    setIsMultiLine((prev) => {
      if (value.includes("\n")) return true;
      if (prev) return value.length > 10;
      return scrollHeight > MULTILINE_THRESHOLD;
    });
  }, [value]);

  const isStacked = isMultiLine && value.length > 0;

  function submit() {
    const text = value.trim();
    if (!text || disabled) return;
    onSend(text);
    setValue("");
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  }

  const hasContent = value.trim().length > 0;

  const addButton = (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={t("composer.add")}
      className="size-9 shrink-0 rounded-full"
    >
      <HugeiconsIcon icon={Add01Icon} className="size-[20px]" strokeWidth={1.5} />
    </Button>
  );

  const micButton = (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={() => setListening((v) => !v)}
      aria-label={listening ? t("composer.stopListening") : t("composer.voiceInput")}
      aria-pressed={listening}
      className={cn(
        "size-9 shrink-0 rounded-full",
        listening && "bg-foreground/10 text-foreground hover:bg-foreground/15",
      )}
    >
      <HugeiconsIcon
        icon={listening ? StopCircleIcon : Mic02Icon}
        className={cn("size-[20px]", listening && "animate-pulse")}
        strokeWidth={1.5}
      />
    </Button>
  );

  const stopButton =
    isStreaming && onStop ? (
      <Button
        type="button"
        size="icon"
        onClick={onStop}
        aria-label={t("composer.stopGenerating")}
        className="bg-foreground/80 hover:bg-foreground/70 text-background size-10 shrink-0 rounded-full"
      >
        <HugeiconsIcon icon={StopIcon} className="size-[16px]" strokeWidth={2} />
      </Button>
    ) : null;

  const sendButton =
    !isStreaming && hasContent ? (
      <Button
        type="submit"
        size="icon"
        onPointerDown={ripple}
        disabled={disabled}
        className="relative size-10 shrink-0 overflow-hidden rounded-full"
        aria-label={t("composer.sendMessage")}
      >
        <HugeiconsIcon icon={ArrowUp02Icon} className="size-[20px]" strokeWidth={2} />
      </Button>
    ) : null;

  const trailingButton = stopButton ?? sendButton;

  const leftCluster = <div className="flex items-center gap-1">{addButton}</div>;
  const rightCluster = (
    <div className="flex items-center gap-1">
      {micButton}
      {trailingButton}
    </div>
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className={cn(
        "bg-card group relative flex w-full border p-2 transition-shadow md:py-1",
        isStacked
          ? "flex-col gap-1.5 rounded-[28px]"
          : "flex-row items-center gap-1 rounded-full md:rounded-[28px]",
        // Listening swaps the focus chrome out so the ring doesn't fight the pulse.
        listening
          ? "listening-ring focus-within:ring-0"
          : "focus-within:ring-ring/40 shadow-sm focus-within:shadow-md focus-within:ring-4",
      )}
      role="search"
      aria-label={t("composer.ask")}
    >
      <div className={cn("relative min-w-0", isStacked ? "w-full" : "order-2 flex-1")}>
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
          rows={1}
          autoFocus={autoFocus}
          aria-label={t("composer.message")}
          placeholder={placeholder ?? t("composer.placeholder")}
          className={cn(
            // `block` kills the inline-element descender gap below the textarea
            // (it defaults to inline-block), which otherwise left ~6px of phantom
            // space under it and pushed the single-line text ~3px above center.
            "placeholder:text-muted-foreground/80 relative z-0 block max-h-[200px] min-h-[44px] w-full resize-none border-0 bg-transparent px-2 py-2 text-[17px] leading-7 outline-none md:text-base",
            "focus-visible:ring-0",
          )}
        />
      </div>

      {isStacked ? (
        <div className="flex w-full items-center justify-between gap-1">
          {leftCluster}
          {rightCluster}
        </div>
      ) : (
        <>
          <div className="order-1 flex shrink-0 items-center gap-1">{leftCluster}</div>
          <div className="order-3 flex shrink-0 items-center gap-1">{rightCluster}</div>
        </>
      )}
    </form>
  );
}
