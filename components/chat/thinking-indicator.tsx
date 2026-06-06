"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

/**
 * Keys for the status texts that cycle while the model thinks. Short so the
 * layout doesn't reflow on swap; the loop ends on the generic "Thinking…"
 * catch-all.
 */
const STATUS_KEYS = [
  "thinking.readingNotes",
  "thinking.searchingCorpus",
  "thinking.pullingContext",
  "thinking.composingAnswer",
  "thinking.thinking",
] as const;

const ROTATE_MS = 1800;

/**
 * The streaming "thinking" indicator — a spinning crescent arc beside a
 * rotating status line. Shown from submit until the first text token lands
 * in the new assistant message.
 */
export function ThinkingIndicator() {
  const t = useTranslations("chat");
  const [idx, setIdx] = useState(0);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (prefersReducedMotion) return;
    const id = setInterval(() => {
      setIdx((i) => (i + 1) % STATUS_KEYS.length);
    }, ROTATE_MS);
    return () => clearInterval(id);
  }, [prefersReducedMotion]);

  const statusText = t(STATUS_KEYS[idx]);

  return (
    <div className="ml-1 flex items-center gap-3">
      {/* Spinning crescent arc — 40% of the circumference visible. */}
      <div
        className="relative inline-flex shrink-0 items-center justify-center"
        style={{ width: 28, height: 28 }}
      >
        <svg
          aria-hidden
          viewBox="0 0 28 28"
          width={28}
          height={28}
          className={
            prefersReducedMotion
              ? "text-primary"
              : "text-primary animate-spin"
          }
          style={prefersReducedMotion ? undefined : { animationDuration: "1.4s" }}
        >
          <circle
            cx="14"
            cy="14"
            r="12"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="30 46"
          />
        </svg>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={statusText}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
          className="text-muted-foreground text-sm"
          aria-live="polite"
        >
          {statusText}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}
