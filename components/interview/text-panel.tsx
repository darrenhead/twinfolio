"use client";

import * as React from "react";
import { Chat, useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";

import { ChatThread } from "@/components/chat/chat-thread";
import { Composer } from "@/components/chat/composer";
import type { InterviewPanelHandle, TranscriptEntry } from "@/lib/interview/types";

/** Hidden seed message that prompts the twin to open the interview. Filtered
 *  out of the rendered thread and the saved transcript. */
const KICKOFF = "I'm ready — please introduce this briefly and ask your first question.";

type TextPanelProps = {
  twinName: string;
  onEnd: (payload: { transcript: TranscriptEntry[] }) => void;
  /** Reports whether there's enough captured to end + review. */
  onCanEndChange?: (canEnd: boolean) => void;
};

/**
 * The text interview. Reuses the SAME chat surface as the public site —
 * `ChatThread` (identical message bubbles + thinking indicator) and the real
 * `Composer` pill — so it's pixel-consistent. The twin asks the owner questions
 * via POST /api/interview/turn; a kickoff seed gets it to speak first.
 *
 * Ending is driven from the parent header (the `end` imperative handle), so the
 * composer area is left exactly like the real chat with nothing extra.
 */
export const TextPanel = React.forwardRef<InterviewPanelHandle, TextPanelProps>(
  function TextPanel({ twinName, onEnd, onCanEndChange }, ref) {
    void twinName;

    const chat = React.useMemo(
      () =>
        new Chat<UIMessage>({
          messages: [],
          transport: new DefaultChatTransport({ api: "/api/interview/turn" }),
        }),
      [],
    );

    const { messages, sendMessage, status, stop } = useChat({ chat });
    const startedRef = React.useRef(false);

    // Get the twin to ask the first question on mount.
    React.useEffect(() => {
      if (startedRef.current) return;
      startedRef.current = true;
      void sendMessage({ text: KICKOFF });
    }, [sendMessage]);

    // Hide the kickoff seed from the rendered thread — the twin appears to open.
    const visibleMessages = React.useMemo(
      () => messages.filter((m) => !(m.role === "user" && textOf(m) === KICKOFF)),
      [messages],
    );

    const entries = React.useMemo<TranscriptEntry[]>(
      () =>
        visibleMessages
          .map((m, i) => ({
            role: m.role === "assistant" ? ("twin" as const) : ("you" as const),
            text: textOf(m),
            at: i,
          }))
          .filter((e) => e.text.trim().length > 0),
      [visibleMessages],
    );

    const busy = status === "submitted" || status === "streaming";
    const youTurns = entries.filter((e) => e.role === "you").length;

    React.useEffect(() => {
      onCanEndChange?.(youTurns > 0);
    }, [youTurns, onCanEndChange]);

    React.useImperativeHandle(
      ref,
      () => ({
        end: () => {
          if (busy) stop();
          onEnd({ transcript: entries });
        },
      }),
      [busy, stop, onEnd, entries],
    );

    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <ChatThread messages={visibleMessages} status={status} />

        {/* Identical to the public chat composer wrapper. */}
        <div className="relative z-30 mx-auto w-full max-w-3xl px-3 pb-[max(env(safe-area-inset-bottom),12px)] md:px-6 md:pb-4">
          <Composer
            placeholder="Type your answer…"
            onSend={(text) => sendMessage({ text })}
            status={status}
            onStop={stop}
          />
        </div>
      </div>
    );
  },
);

/** Concatenate the text parts of a UIMessage. */
function textOf(m: UIMessage): string {
  return m.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
}
