"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Mic, MessageSquareText, PhoneOff, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/site/theme-toggle";
import { LanguagePicker } from "@/components/i18n/language-picker";
import { VoicePanel } from "@/components/interview/voice-panel";
import { TextPanel } from "@/components/interview/text-panel";
import { CostSummary } from "@/components/interview/cost-summary";
import type {
  InterviewMode,
  InterviewPanelHandle,
  LiveUsage,
  ProjectScope,
  TranscriptEntry,
} from "@/lib/interview/types";

type Phase =
  | { kind: "choose" }
  | { kind: "voice" }
  | { kind: "text" }
  | {
      kind: "review";
      mode: InterviewMode;
      transcript: TranscriptEntry[];
      usage: LiveUsage | null;
      language: string;
    };

/**
 * The self-interview. Pick voice (Gemini Live) or text, run the conversation,
 * then review the captured transcript + cost and save it into the corpus.
 *
 * It owns its header bar: "End & review" sits top-right (red) and drives the
 * active panel's `end()` imperative handle; the left side is "Back to setup"
 * (embedded, inside onboarding) or the interview title + close (standalone).
 */
export function InterviewExperience({
  name,
  hasOpenRouter,
  hasGemini,
  voiceEnabled,
  liveModel,
  voiceLanguage,
  avatarUrl,
  defaultMode,
  projectScope,
  persona,
  variant = "standalone",
  onClose,
}: {
  name: string;
  hasOpenRouter: boolean;
  hasGemini: boolean;
  voiceEnabled: boolean;
  liveModel: string;
  voiceLanguage?: string;
  /** Persona avatar (path or data URL) — animated on the orb while you speak. */
  avatarUrl?: string;
  defaultMode?: InterviewMode;
  /** When set, the interview is scoped to one project: the interviewer prompt
   *  focuses on it and the save target is pre-selected to it. */
  projectScope?: ProjectScope;
  /** Owner-supplied DRAFT identity from the onboarding wizard. When present it's
   *  forwarded to the text/voice panels and POSTed to the interview routes, so a
   *  fresh clone interviews the real new owner — not the shipped example persona. */
  persona?: { name: string; role: string; positioning: string; guardrails: string };
  variant?: "standalone" | "embedded";
  onClose?: () => void;
}) {
  const t = useTranslations("interview");
  const voiceAvailable = voiceEnabled && hasGemini;

  const [phase, setPhase] = React.useState<Phase>(() => {
    if (defaultMode === "voice" && voiceAvailable) return { kind: "voice" };
    if (defaultMode === "text") return { kind: "text" };
    return { kind: "choose" };
  });

  const panelRef = React.useRef<InterviewPanelHandle | null>(null);
  // The active panel reports this via onCanEndChange; reset to false whenever we
  // (re)enter a panel so a stale value can't briefly enable End on a fresh start.
  const [canEnd, setCanEnd] = React.useState(false);
  const pickMode = React.useCallback((mode: InterviewMode) => {
    setCanEnd(false);
    setPhase({ kind: mode });
  }, []);

  const leave = React.useCallback(() => {
    if (variant === "embedded" && onClose) onClose();
    // Standalone: the interview is launched from /admin, so close returns there
    // (not the public home page).
    else if (typeof window !== "undefined") window.location.assign("/admin");
  }, [variant, onClose]);

  // Voice carries its own "End & review" beside the mic; only text leans on the
  // header button (its surface is the chat composer, with no controls bar).
  const showEnd = phase.kind === "text";
  const endButton = showEnd ? (
    <Button
      type="button"
      variant="destructive"
      size="sm"
      onClick={() => panelRef.current?.end()}
      disabled={!canEnd}
      className="rounded-full"
    >
      <PhoneOff className="size-3.5" aria-hidden />
      {t("endAndReview")}
    </Button>
  ) : null;

  const body = (
    <>
      {phase.kind === "choose" ? (
        <ModeChooser
          voiceAvailable={voiceAvailable}
          voiceEnabled={voiceEnabled}
          hasGemini={hasGemini}
          hasOpenRouter={hasOpenRouter}
          projectScope={projectScope}
          onPick={pickMode}
        />
      ) : null}

      {phase.kind === "voice" ? (
        <VoicePanel
          ref={panelRef}
          twinName={name}
          liveModel={liveModel}
          voiceLanguage={voiceLanguage}
          avatarUrl={avatarUrl}
          projectScope={projectScope}
          persona={persona}
          onExit={() => setPhase({ kind: "choose" })}
          onCanEndChange={setCanEnd}
          onEnd={({ transcript, usage, language }) =>
            setPhase({ kind: "review", mode: "voice", transcript, usage, language })
          }
        />
      ) : null}

      {phase.kind === "text" ? (
        <TextPanel
          ref={panelRef}
          twinName={name}
          projectScope={projectScope}
          persona={persona}
          onCanEndChange={setCanEnd}
          onEnd={({ transcript }) =>
            setPhase({ kind: "review", mode: "text", transcript, usage: null, language: "" })
          }
        />
      ) : null}

      {phase.kind === "review" ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <CostSummary
            mode={phase.mode}
            transcript={phase.transcript}
            usage={phase.usage}
            liveModel={liveModel}
            twinName={name}
            hasGemini={hasGemini}
            language={phase.language}
            projectScope={projectScope}
            onRestart={() => setPhase({ kind: "choose" })}
            onClose={leave}
          />
        </div>
      ) : null}
    </>
  );

  // ── Embedded: header = Back to setup (left) + End & review (right). ──────────
  if (variant === "embedded") {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <header className="bg-background/85 supports-[backdrop-filter]:bg-background/70 z-20 shrink-0 backdrop-blur pt-[env(safe-area-inset-top)]">
          <div className="mx-auto flex w-full max-w-[1400px] items-center justify-between gap-3 px-4 py-3 md:px-8 md:py-4">
            <button
              type="button"
              onClick={leave}
              className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm font-medium"
            >
              <ArrowLeft className="size-4" aria-hidden />
              {t("backToSetup")}
            </button>
            <div className="flex items-center gap-2">
              {endButton}
              <LanguagePicker />
              <ThemeToggle />
            </div>
          </div>
        </header>
        <main className="flex min-h-0 flex-1 flex-col">{body}</main>
      </div>
    );
  }

  // ── Standalone: title + close, with End & review when active. ────────────────
  return (
    <div className="bg-background flex h-dvh flex-col">
      <header className="flex h-14 shrink-0 items-center justify-between px-4">
        <div className="text-sm font-medium">{t("title")}</div>
        <div className="flex items-center gap-2">
          {endButton}
          <LanguagePicker />
          <ThemeToggle />
          <Link
            href="/admin"
            className="text-muted-foreground hover:bg-muted hover:text-foreground flex size-9 items-center justify-center rounded-full transition-colors"
            aria-label={t("closeInterview")}
          >
            <X className="size-4" aria-hidden />
          </Link>
        </div>
      </header>
      <main className="flex min-h-0 flex-1 flex-col">{body}</main>
    </div>
  );
}

function ModeChooser({
  voiceAvailable,
  voiceEnabled,
  hasGemini,
  hasOpenRouter,
  projectScope,
  onPick,
}: {
  voiceAvailable: boolean;
  voiceEnabled: boolean;
  hasGemini: boolean;
  hasOpenRouter: boolean;
  projectScope?: ProjectScope;
  onPick: (mode: InterviewMode) => void;
}) {
  const t = useTranslations("interview");
  const voiceReason = !voiceEnabled
    ? t("voiceOffReason")
    : !hasGemini
      ? t("voiceNoGeminiReason")
      : null;

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-8 px-6 py-10">
      <div className="max-w-lg space-y-2 text-center">
        {projectScope ? (
          <p className="text-primary text-xs font-medium tracking-wide uppercase">
            {t("projectLabel", { name: projectScope.name })}
          </p>
        ) : null}
        <h1 className="text-2xl font-semibold tracking-tight">
          {projectScope
            ? t("chooser.titleProject", { name: projectScope.name })
            : t("chooser.title")}
        </h1>
        <p className="text-muted-foreground text-sm leading-relaxed">
          {projectScope
            ? t("chooser.descriptionProject", { name: projectScope.name })
            : t("chooser.description")}
        </p>
      </div>

      <div className="grid w-full max-w-2xl gap-4 sm:grid-cols-2">
        <ModeCard
          icon={<Mic className="size-5" aria-hidden />}
          title={t("chooser.voiceTitle")}
          badge={t("chooser.voiceBadge")}
          description={t("chooser.voiceDescription")}
          disabled={!voiceAvailable}
          reason={voiceReason}
          reasonHref={voiceEnabled && !hasGemini ? "/admin/settings/keys" : undefined}
          onClick={() => onPick("voice")}
        />
        <ModeCard
          icon={<MessageSquareText className="size-5" aria-hidden />}
          title={t("chooser.textTitle")}
          description={t("chooser.textDescription")}
          reason={hasOpenRouter ? null : t("chooser.textNoOpenRouterReason")}
          reasonHref={hasOpenRouter ? undefined : "/admin/settings/keys"}
          onClick={() => onPick("text")}
        />
      </div>
    </div>
  );
}

function ModeCard({
  icon,
  title,
  badge,
  description,
  disabled = false,
  reason,
  reasonHref,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  badge?: string;
  description: string;
  disabled?: boolean;
  reason?: string | null;
  /** When set, the reason renders as a link (e.g. "add a key here") instead of
   *  plain text — it lives OUTSIDE the (possibly disabled) card button. */
  reasonHref?: string;
  onClick: () => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className={cn(
          "group border-border flex flex-1 flex-col gap-3 rounded-xl border p-5 text-start transition-all",
          "focus-visible:ring-ring/40 outline-none focus-visible:ring-3",
          disabled
            ? "cursor-not-allowed opacity-60"
            : "hover:border-primary/50 hover:bg-primary/[0.03] hover:shadow-sm",
        )}
      >
        <div className="flex items-center justify-between">
          <span
            className={cn(
              "bg-primary/10 text-primary flex size-10 items-center justify-center rounded-lg",
              !disabled && "group-hover:bg-primary/15",
            )}
          >
            {icon}
          </span>
          {badge ? (
            <span className="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-[11px] font-medium">
              {badge}
            </span>
          ) : null}
        </div>
        <div className="space-y-1">
          <h3 className="font-semibold">{title}</h3>
          <p className="text-muted-foreground text-sm leading-relaxed">{description}</p>
        </div>
      </button>
      {reason ? (
        reasonHref ? (
          <Link
            href={reasonHref}
            className="text-primary/90 hover:text-primary px-1 text-xs underline-offset-2 hover:underline"
          >
            {reason} →
          </Link>
        ) : (
          <p className="text-muted-foreground/70 px-1 text-xs">{reason}</p>
        )
      ) : null}
    </div>
  );
}
