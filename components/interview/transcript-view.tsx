"use client";

import { cn } from "@/lib/utils";
import type { TranscriptEntry, TranscriptRole } from "@/lib/interview/types";

/**
 * Live voice transcript, styled to MATCH the real chat (`components/chat/message`):
 * the twin reads as plain left-aligned text (like an assistant turn), you read as
 * the muted right-aligned pill (like a user turn). Optional "ghost" lines show
 * the in-progress utterance for each role while speech is still streaming.
 */
export function TranscriptView({
  entries,
  partialTwin,
  partialYou,
  twinName,
  className,
}: {
  entries: TranscriptEntry[];
  partialTwin?: string;
  partialYou?: string;
  /** Accepted for API parity with the chat; the real chat shows no per-line label. */
  twinName?: string;
  className?: string;
}) {
  void twinName;
  const hasAny = entries.length > 0 || Boolean(partialTwin) || Boolean(partialYou);
  if (!hasAny) return null;

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {entries.map((e, i) => (
        <Line key={`${e.role}-${i}-${e.at}`} role={e.role} text={e.text} />
      ))}
      {/* Turn order during a live exchange: you speak, then the twin replies.
          Your in-progress line can still be streaming (input transcription lags)
          when the twin starts answering, so render "you" ABOVE "twin" — otherwise
          the twin's reply appears above your most recent words. */}
      {partialYou ? <Line role="you" text={partialYou} ghost /> : null}
      {partialTwin ? <Line role="twin" text={partialTwin} ghost /> : null}
    </div>
  );
}

function Line({
  role,
  text,
  ghost = false,
}: {
  role: TranscriptRole;
  text: string;
  ghost?: boolean;
}) {
  if (role === "you") {
    return (
      <div className="flex w-full justify-end">
        <div
          className={cn(
            "bg-muted text-foreground w-fit max-w-[85%] rounded-3xl px-4 py-2.5 text-[15px] leading-relaxed md:max-w-[75%]",
            ghost && "opacity-60",
          )}
        >
          <p className="whitespace-pre-wrap">
            {text}
            {ghost ? <span className="ml-0.5 inline-block animate-pulse">…</span> : null}
          </p>
        </div>
      </div>
    );
  }
  // Twin = assistant turn: plain, left-aligned, no bubble.
  return (
    <div className="flex w-full justify-start">
      <div
        className={cn(
          "text-foreground max-w-none text-[15px] leading-7 whitespace-pre-wrap",
          ghost && "opacity-60",
        )}
      >
        {text}
        {ghost ? <span className="ml-0.5 inline-block animate-pulse">…</span> : null}
      </div>
    </div>
  );
}
