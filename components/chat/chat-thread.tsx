"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import type { UIMessage } from "ai";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowDown01Icon } from "@hugeicons/core-free-icons";

import { Message } from "./message";
import { ThinkingIndicator } from "./thinking-indicator";
import { cn } from "@/lib/utils";

export type ChatStatus = "submitted" | "streaming" | "ready" | "error";

type ChatThreadProps = {
  messages: UIMessage[];
  status: ChatStatus;
};

/**
 * Scrolling message list. Anchors a new user turn near the top of the visible
 * area on submit (so the visitor reads the response from line one), follows
 * the bottom on mount/hydration, and surfaces a floating scroll-to-latest
 * button when the visitor scrolls up.
 */
export const ChatThread = memo(ChatThreadComponent);

function ChatThreadComponent({ messages, status }: ChatThreadProps) {
  const t = useTranslations("chat");
  const scrollerRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const lastAnchoredIdRef = useRef<string | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const [atBottom, setAtBottom] = useState(true);

  // Anchor the new user turn near the top of the visible chat area on submit.
  useEffect(() => {
    if (status !== "submitted" && status !== "streaming") return;
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    if (!lastUser || lastUser.id === lastAnchoredIdRef.current) return;
    const el = document.querySelector<HTMLElement>(
      `[data-user-msg-id="${lastUser.id}"]`,
    );
    if (!el) return;
    requestAnimationFrame(() => {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      lastAnchoredIdRef.current = lastUser.id;
    });
  }, [messages, status]);

  // Passive bottom-follow at mount / hydration only.
  useEffect(() => {
    if (messages.length === 0) return;
    endRef.current?.scrollIntoView({ behavior: "auto", block: "end" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Track "is the visitor near the bottom?" for the scroll-to-bottom button.
  useEffect(() => {
    const root = scrollerRef.current;
    if (!root) return;
    let frame = 0;
    const recompute = () => {
      const distance = root.scrollHeight - root.scrollTop - root.clientHeight;
      setAtBottom(distance <= 200);
    };
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        recompute();
      });
    };
    root.addEventListener("scroll", onScroll, { passive: true });
    const ro = new ResizeObserver(onScroll);
    ro.observe(root);
    recompute();
    return () => {
      root.removeEventListener("scroll", onScroll);
      ro.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  // Keep the thinking indicator visible until the FIRST text token lands in
  // the new assistant message — the server emits data-citation parts before
  // any text, so status flips to "streaming" while the message is still empty.
  const isThinkingVisible = useMemo(() => {
    if (status === "submitted") return true;
    if (status !== "streaming") return false;
    const last = messages[messages.length - 1];
    if (!last || last.role !== "assistant") return true;
    const hasText = last.parts.some(
      (p) => p.type === "text" && typeof p.text === "string" && p.text.length > 0,
    );
    return !hasText;
  }, [status, messages]);

  const showScrollToBottom = !atBottom && messages.length > 0;

  function handleScrollToBottom() {
    endRef.current?.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "end",
    });
  }

  return (
    <div className="relative z-10 flex min-h-0 flex-1 flex-col">
      <div
        ref={scrollerRef}
        className="relative flex flex-1 flex-col overflow-y-auto"
      >
        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-2 px-3 py-6 md:px-6">
          {messages.map((m) => (
            <div
              key={m.id}
              data-user-msg-id={m.role === "user" ? m.id : undefined}
            >
              <Message message={m} />
            </div>
          ))}

          <AnimatePresence>
            {isThinkingVisible ? (
              <motion.div
                key="thinking"
                initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -2 }}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.22,
                  ease: [0.2, 0, 0, 1],
                }}
              >
                <ThinkingIndicator />
              </motion.div>
            ) : null}
          </AnimatePresence>

          {/* Bottom padding so the last turn doesn't sit flush against the
              input chrome. */}
          <div className="h-24 shrink-0" />
          <div ref={endRef} aria-hidden />
        </div>
      </div>

      <AnimatePresence initial={false}>
        {showScrollToBottom ? (
          <motion.button
            key="scroll-to-bottom"
            type="button"
            onClick={handleScrollToBottom}
            aria-label={t("scrollToLatest")}
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.2,
              ease: [0.2, 0, 0, 1],
            }}
            className={cn(
              "absolute bottom-[calc(env(safe-area-inset-bottom)+96px)] left-1/2 z-30 -translate-x-1/2",
              "flex h-10 w-10 items-center justify-center rounded-full",
              "border-border/60 bg-card text-foreground border shadow-sm",
              "transition-colors duration-150",
              "hover:bg-muted",
              "focus-visible:ring-primary/40 focus-visible:ring-2 focus-visible:outline-none",
            )}
          >
            <HugeiconsIcon icon={ArrowDown01Icon} className="size-4" strokeWidth={2} />
          </motion.button>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
