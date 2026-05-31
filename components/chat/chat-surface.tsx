"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { ArrowUp, Square } from "lucide-react";
import type { CitationData } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CitationStrip } from "@/components/chat/citation-strip";
import { cn } from "@/lib/utils";

/**
 * Chat message shape: assistant turns may carry `data-citation` parts whose
 * payload is a CitationData. Typing the data parts lets us read `part.data`.
 */
type ChatMessage = UIMessage<unknown, { citation: CitationData }>;

type ChatSurfaceProps = {
  greeting: string;
  personaName: string;
};

/** Pull the rendered text out of a message's parts. */
function messageText(message: ChatMessage): string {
  return message.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join("");
}

/** Collect citation payloads from a message's data parts. */
function messageCitations(message: ChatMessage): CitationData[] {
  return message.parts
    .filter((p): p is { type: "data-citation"; id?: string; data: CitationData } =>
      p.type === "data-citation",
    )
    .map((p) => p.data)
    .sort((a, b) => a.n - b.n);
}

export function ChatSurface({ greeting, personaName }: ChatSurfaceProps) {
  const { messages, sendMessage, status, error, stop } = useChat<ChatMessage>({
    transport: new DefaultChatTransport({ api: "/api/chat" }),
  });

  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const isBusy = status === "submitted" || status === "streaming";
  const canSend = input.trim().length > 0 && !isBusy;

  // Autoscroll to the latest content as it streams in.
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, status]);

  // The server returns 429 with a body message when usage caps are hit. The
  // transport surfaces that as an Error; show a graceful, readable notice.
  const errorMessage = useMemo(() => {
    if (!error) return null;
    const raw = error.message?.trim();
    if (!raw) return "Something went wrong. Please try again.";
    // Transport errors for non-2xx often look like a JSON or plain-text body.
    try {
      const parsed = JSON.parse(raw) as { error?: string; message?: string };
      return parsed.error || parsed.message || raw;
    } catch {
      return raw;
    }
  }, [error]);

  function submit() {
    const text = input.trim();
    if (!text || isBusy) return;
    setInput("");
    void sendMessage({ text });
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Enter to send, Shift+Enter for a newline.
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  }

  return (
    <div className="flex w-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-lg">
      {/* Transcript */}
      <div
        ref={scrollRef}
        className="flex max-h-[28rem] min-h-[18rem] flex-col gap-4 overflow-y-auto p-4 sm:p-6"
      >
        {/* Greeting — shown as the first assistant bubble before any messages. */}
        <Bubble role="assistant" name={personaName}>
          <p className="whitespace-pre-wrap leading-relaxed">{greeting}</p>
        </Bubble>

        {messages.map((message) => {
          const text = messageText(message);
          const citations =
            message.role === "assistant" ? messageCitations(message) : [];
          return (
            <Bubble
              key={message.id}
              role={message.role === "user" ? "user" : "assistant"}
              name={message.role === "user" ? "You" : personaName}
            >
              {text ? (
                <p className="whitespace-pre-wrap leading-relaxed">{text}</p>
              ) : message.role === "assistant" && isBusy ? (
                <ThinkingDots />
              ) : null}
              {citations.length > 0 ? <CitationStrip citations={citations} /> : null}
            </Bubble>
          );
        })}

        {/* Thinking indicator while waiting for the stream to start. */}
        {status === "submitted" ? (
          <Bubble role="assistant" name={personaName}>
            <ThinkingDots />
          </Bubble>
        ) : null}

        {errorMessage ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-foreground"
          >
            {errorMessage}
          </div>
        ) : null}

        <div ref={endRef} />
      </div>

      {/* Composer */}
      <div className="border-t border-border bg-background/40 p-3 sm:p-4">
        <div className="flex items-end gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            rows={1}
            placeholder={`Ask ${personaName} anything…`}
            aria-label="Message"
            className="max-h-40 min-h-[2.5rem] flex-1 resize-none"
          />
          {isBusy ? (
            <Button
              type="button"
              size="icon"
              variant="secondary"
              aria-label="Stop generating"
              onClick={() => stop()}
            >
              <Square className="size-4" />
            </Button>
          ) : (
            <Button
              type="button"
              size="icon"
              aria-label="Send message"
              disabled={!canSend}
              onClick={submit}
            >
              <ArrowUp className="size-4" />
            </Button>
          )}
        </div>
        <p className="mt-2 px-1 text-[11px] text-muted-foreground">
          Press Enter to send · Shift+Enter for a new line
        </p>
      </div>
    </div>
  );
}

function Bubble({
  role,
  name,
  children,
}: {
  role: "user" | "assistant";
  name: string;
  children: React.ReactNode;
}) {
  const isUser = role === "user";
  return (
    <div className={cn("flex flex-col gap-1", isUser ? "items-end" : "items-start")}>
      <span className="px-1 text-[11px] font-medium text-muted-foreground">{name}</span>
      <div
        className={cn(
          "max-w-[85%] rounded-2xl px-4 py-2.5 text-sm",
          isUser
            ? "rounded-br-sm bg-primary text-primary-foreground"
            : "rounded-bl-sm border border-border bg-muted/50 text-foreground",
        )}
      >
        {children}
      </div>
    </div>
  );
}

function ThinkingDots() {
  return (
    <span className="inline-flex items-center gap-1 py-1" aria-label="Thinking">
      <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.3s]" />
      <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.15s]" />
      <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground" />
    </span>
  );
}
