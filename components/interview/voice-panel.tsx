"use client";

import * as React from "react";
import { ArrowLeft, Mic, MicOff, Pause, PhoneOff, Play } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { VoiceOrb, type OrbLevels } from "@/components/interview/voice-orb";
import { TranscriptView } from "@/components/interview/transcript-view";
import { LanguageSelect } from "@/components/interview/language-select";
import { LiveInterviewSession, type LiveSessionState } from "@/lib/interview/live-session";
import { formatUsd, liveSessionCost } from "@/lib/interview/pricing";
import type {
  InterviewPanelHandle,
  LiveUsage,
  ProjectScope,
  TranscriptEntry,
} from "@/lib/interview/types";

type VoicePanelProps = {
  twinName: string;
  liveModel: string;
  /** Configured default spoken language (BCP-47); the splash picker can override. */
  voiceLanguage?: string;
  /** Persona avatar (path or data URL); shown on the orb while you speak. */
  avatarUrl?: string;
  /** When set, the interview is scoped to one project — sent in the ephemeral
   *  token request so the server tailors the Live system instruction to it. */
  projectScope?: ProjectScope;
  /** Owner-supplied DRAFT identity (onboarding wizard). When present it's sent in
   *  the ephemeral-token request so the voice interview asks about the real new
   *  owner instead of the shipped example config.persona. */
  persona?: { name: string; role: string; positioning: string; guardrails: string };
  onEnd: (payload: {
    transcript: TranscriptEntry[];
    usage: LiveUsage | null;
    /** BCP-47 language the session ran in (for language-matched distillation). */
    language: string;
  }) => void;
  onExit: () => void;
  /** Reports whether the call can be ended (drives the header's End button). */
  onCanEndChange?: (canEnd: boolean) => void;
};

/**
 * The voice interview: a Gemini Live realtime call. Tap to connect (a user
 * gesture is required for mic + audio playback), then just talk — the twin asks,
 * you answer, and the transcript builds live. Ending is driven from the parent
 * header (the `end` imperative handle); the bottom bar carries only mute.
 */
export const VoicePanel = React.forwardRef<InterviewPanelHandle, VoicePanelProps>(
  function VoicePanel(
    {
      twinName,
      liveModel,
      voiceLanguage,
      avatarUrl,
      projectScope,
      persona,
      onEnd,
      onExit,
      onCanEndChange,
    },
    ref,
  ) {
    const t = useTranslations("interview");
    const format = useFormatter();
    const sessionRef = React.useRef<LiveInterviewSession | null>(null);
    // Stable sampler the orb polls each frame for the live speaking amplitudes.
    // It reads sessionRef lazily, so it keeps working across session restarts.
    const levelsRef = React.useRef<() => OrbLevels>(() => ({
      input: sessionRef.current?.inputLevel() ?? 0,
      output: sessionRef.current?.outputLevel() ?? 0,
    }));
    // Stable handle to the latest end() — wired in an effect below — so the live
    // session's onEndRequested (twin ending the call) hits the current closure.
    const endRef = React.useRef<() => void>(() => {});
    // Generation counter: each start() bumps it, and the unmount cleanup bumps it
    // too — so a stale session's late callbacks (after restart/reconnect/unmount)
    // bail instead of bleeding state into the current session. React 18 ignores
    // setState-after-unmount, so no separate `mounted` flag is needed (that one
    // was StrictMode-fragile and could wedge the panel on the splash).
    const genRef = React.useRef(0);
    // Authoritative transcript/usage snapshots written inside callbacks, so end()
    // reads the freshly-flushed lines after stop() (React state lags by a tick).
    const entriesRef = React.useRef<TranscriptEntry[]>([]);
    const usageRef = React.useRef<LiveUsage | null>(null);

    const [state, setState] = React.useState<LiveSessionState>("closed");
    const [language, setLanguage] = React.useState(voiceLanguage ?? "");
    const [muted, setMuted] = React.useState(false);
    const [entries, setEntries] = React.useState<TranscriptEntry[]>([]);
    const [partialTwin, setPartialTwin] = React.useState("");
    const [partialYou, setPartialYou] = React.useState("");
    const [usage, setUsage] = React.useState<LiveUsage | null>(null);
    const [error, setError] = React.useState<string | null>(null);
    // Transient tool activity (e.g. the twin reading a link the owner shared).
    const [activity, setActivity] = React.useState<string | null>(null);

    const scrollerRef = React.useRef<HTMLDivElement>(null);
    React.useEffect(() => {
      scrollerRef.current?.scrollTo({ top: scrollerRef.current.scrollHeight, behavior: "smooth" });
    }, [entries, partialTwin, partialYou]);

    const start = React.useCallback(async () => {
      setError(null);
      setActivity(null);
      await sessionRef.current?.stop();
      const gen = ++genRef.current;
      const live = () => gen === genRef.current;

      const session = new LiveInterviewSession({
        onTranscript: (entry) => {
          if (!live()) return;
          entriesRef.current = [...entriesRef.current, entry];
          setEntries(entriesRef.current);
          if (entry.role === "twin") setPartialTwin("");
          else setPartialYou("");
        },
        onPartial: (role, text) => {
          if (!live()) return;
          if (role === "twin") setPartialTwin(text);
          else setPartialYou(text);
        },
        onUsage: (u) => {
          if (!live()) return;
          usageRef.current = u;
          setUsage(u);
        },
        onStateChange: (s) => {
          if (!live()) return;
          setState(s);
        },
        onError: (m) => {
          if (!live()) return;
          setError(m);
        },
        onEndRequested: () => {
          // The twin wrapped up and called end_interview — end + review, exactly
          // as if the owner had tapped the button. endRef stays current across
          // renders so this never fires a stale `end`.
          if (!live()) return;
          endRef.current();
        },
        onActivity: (label) => {
          if (!live()) return;
          setActivity(label);
        },
        language,
        projectScope,
        // The owner's draft identity (onboarding) — the session forwards it in the
        // token-mint POST so the voice interview asks about the real new owner.
        ...(persona ? { persona } : {}),
      });
      sessionRef.current = session;
      await session.start();
    }, [language, projectScope, persona]);

    const toggleMute = React.useCallback(() => {
      setMuted((m) => {
        const next = !m;
        sessionRef.current?.setMuted(next);
        return next;
      });
    }, []);

    const togglePause = React.useCallback(() => {
      const session = sessionRef.current;
      if (!session) return;
      if (session.isPaused()) void session.resume();
      else session.pause();
    }, []);

    const end = React.useCallback(async () => {
      // stop() flushes any in-progress line via onTranscript → entriesRef, so the
      // ref holds the final transcript once the await resolves.
      await sessionRef.current?.stop();
      onEnd({ transcript: entriesRef.current, usage: usageRef.current, language });
    }, [onEnd, language]);

    // Keep endRef pointed at the latest end() so the session's onEndRequested
    // (the twin ending the call itself) always invokes the current closure.
    React.useEffect(() => {
      endRef.current = () => void end();
    }, [end]);

    React.useEffect(() => {
      return () => {
        genRef.current += 1;
        void sessionRef.current?.stop();
      };
    }, []);

    const idle = state === "closed" && entries.length === 0 && !partialTwin && !partialYou;
    const canEnd =
      state === "live" || state === "connecting" || state === "paused" || entries.length > 0;
    const paused = state === "paused";

    React.useEffect(() => {
      onCanEndChange?.(canEnd);
    }, [canEnd, onCanEndChange]);

    React.useImperativeHandle(ref, () => ({ end: () => void end() }), [end]);

    const liveCost = liveSessionCost(usage, liveModel);

    // ── Pre-connect splash ─────────────────────────────────────────────────────
    if (idle) {
      return (
        <div className="flex flex-1 flex-col px-6 text-center">
          {/* Main: orb + pitch + start, vertically centered in the space. */}
          <div className="flex flex-1 flex-col items-center justify-center gap-6">
            <VoiceOrb state="closed" />
            <div className="max-w-sm space-y-2">
              <h2 className="text-2xl font-semibold tracking-tight">
                {t("voice.splashTitle", { name: twinName })}
              </h2>
              <p className="text-muted-foreground text-[15px] leading-relaxed text-balance">
                {t("voice.splashDescription")}
              </p>
            </div>
            <div className="flex flex-col items-center gap-3">
              <Button
                type="button"
                onClick={start}
                className="h-14 rounded-full px-9 text-base shadow-md transition-shadow hover:shadow-lg"
              >
                <Mic className="size-5" aria-hidden />
                {t("voice.start")}
              </Button>
              <LanguageSelect
                value={language}
                onValueChange={setLanguage}
                size="sm"
                triggerClassName="text-muted-foreground hover:text-foreground h-8 w-auto min-w-[7rem] border-0 bg-transparent shadow-none"
              />
            </div>
          </div>
          {/* Footer: the quiet escape hatch, set well apart from the primary CTA. */}
          <div className="shrink-0 pb-[max(2rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={onExit}
              className="text-muted-foreground hover:text-foreground text-xs"
            >
              {t("voice.preferToType")}
            </button>
          </div>
        </div>
      );
    }

    // ── Error state ────────────────────────────────────────────────────────────
    if (state === "error") {
      return (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
          <VoiceOrb state="error" />
          <div className="max-w-md space-y-2">
            <h2 className="text-lg font-semibold">{t("voice.errorTitle")}</h2>
            <p className="text-muted-foreground text-sm">
              {error ?? t("voice.errorFallback")}
            </p>
          </div>
          <div className="flex gap-3">
            <Button type="button" onClick={start}>
              <Mic className="size-4" aria-hidden />
              {t("voice.tryAgain")}
            </Button>
            {entries.length > 0 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  onEnd({ transcript: entriesRef.current, usage: usageRef.current, language })
                }
              >
                {t("voice.reviewCaptured")}
              </Button>
            ) : (
              <Button type="button" variant="ghost" onClick={onExit}>
                <ArrowLeft className="size-4" aria-hidden />
                {t("back")}
              </Button>
            )}
          </div>
        </div>
      );
    }

    // ── Live call ──────────────────────────────────────────────────────────────
    // `min-h-0` is load-bearing: without it this flex item keeps its default
    // `min-height: auto` and won't shrink below its content, so the inner
    // scroller never overflows (no scroll, autoscroll is a no-op) and the
    // wizard's `overflow-hidden` clips the transcript instead.
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Orb + status header */}
        <div className="flex shrink-0 flex-col items-center gap-3 pt-6 pb-4">
          <VoiceOrb state={state} muted={muted} levelsRef={levelsRef} avatarUrl={avatarUrl} />
          <div className="flex items-center gap-2 text-sm" role="status" aria-live="polite">
            <span
              className={cn(
                "size-2 rounded-full",
                activity && "bg-amber-500 animate-pulse",
                !activity && state === "connecting" && "bg-amber-500 animate-pulse",
                !activity && paused && "bg-amber-500",
                !activity && state === "live" && !muted && "bg-emerald-500",
                !activity && state === "live" && muted && "bg-muted-foreground",
                !activity && state === "closed" && "bg-muted-foreground",
              )}
              aria-hidden
            />
            <span className="text-muted-foreground">
              {activity
                ? activity
                : state === "connecting"
                  ? t("voice.statusConnecting")
                  : paused
                    ? t("voice.statusPaused")
                    : state === "live"
                      ? muted
                        ? t("voice.statusMuted")
                        : t("voice.statusListening", { name: twinName })
                      : t("voice.statusEnded")}
            </span>
          </div>
          {liveCost.totalUsd > 0 ? (
            <span className="text-muted-foreground/70 text-xs tabular-nums">
              {t("voice.costSoFar", { amount: formatUsd(liveCost.totalUsd, format) })}
            </span>
          ) : null}
        </div>

        {/* Live transcript — polite live region so screen readers hear new lines. */}
        <div
          ref={scrollerRef}
          className="min-h-0 flex-1 overflow-y-auto px-4 pb-4"
          role="log"
          aria-live="polite"
          aria-atomic="false"
          aria-label={t("voice.transcriptLabel")}
        >
          <div className="mx-auto w-full max-w-2xl">
            <TranscriptView
              entries={entries}
              partialTwin={partialTwin}
              partialYou={partialYou}
              twinName={twinName}
            />
          </div>
        </div>

        {/* Controls — mute, pause/resume, and End & review, side by side. */}
        <div className="flex shrink-0 items-center justify-center gap-3 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Button
            type="button"
            variant={muted ? "default" : "outline"}
            size="icon"
            onClick={toggleMute}
            disabled={state !== "live"}
            aria-label={muted ? t("voice.unmute") : t("voice.mute")}
            className="size-12 rounded-full"
          >
            {muted ? (
              <MicOff className="size-5" aria-hidden />
            ) : (
              <Mic className="size-5" aria-hidden />
            )}
          </Button>
          <Button
            type="button"
            variant={paused ? "default" : "outline"}
            size="icon"
            onClick={togglePause}
            disabled={state !== "live" && !paused}
            aria-label={paused ? t("voice.resume") : t("voice.pause")}
            className="size-12 rounded-full"
          >
            {paused ? (
              <Play className="size-5" aria-hidden />
            ) : (
              <Pause className="size-5" aria-hidden />
            )}
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={() => void end()}
            disabled={!canEnd}
            className="h-12 rounded-full"
          >
            <PhoneOff className="size-4" aria-hidden />
            {t("endAndReview")}
          </Button>
        </div>
      </div>
    );
  },
);
