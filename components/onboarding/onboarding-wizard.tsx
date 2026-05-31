"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Loader2,
  Rocket,
  Sparkles,
  type LucideIcon,
  User,
  Palette,
  FolderOpen,
  Cpu,
  Gauge,
  ClipboardCheck,
} from "lucide-react";

import type { TwinfolioConfig } from "@/lib/config/schema";
import type { ThemePayload } from "@/lib/theme/schema";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

import type { ServerFlags, StepId, StepProps } from "./types";
import { IdentityStep } from "./steps/identity-step";
import { BrandStep } from "./steps/brand-step";
import { CorpusStep } from "./steps/corpus-step";
import { ModelsStep } from "./steps/models-step";
import { UsageStep } from "./steps/usage-step";
import { ReviewStep } from "./steps/review-step";
import { PreviewPane } from "./preview-pane";

type StepDef = {
  id: StepId;
  label: string;
  title: string;
  blurb: string;
  icon: LucideIcon;
  Component: React.ComponentType<StepProps>;
};

const STEPS: StepDef[] = [
  {
    id: "identity",
    label: "Identity",
    title: "Who is your twin?",
    blurb: "Name, role, bio, voice, and the projects it can speak to.",
    icon: User,
    Component: IdentityStep,
  },
  {
    id: "brand",
    label: "Brand",
    title: "Make it yours",
    blurb: "Site name, tagline, links, and your theme.",
    icon: Palette,
    Component: BrandStep,
  },
  {
    id: "corpus",
    label: "Corpus",
    title: "Ground it in your story",
    blurb: "Connect a knowledge store so answers stay factual.",
    icon: FolderOpen,
    Component: CorpusStep,
  },
  {
    id: "models",
    label: "Models",
    title: "Choose the brain",
    blurb: "Pick default and fallback models and routing.",
    icon: Cpu,
    Component: ModelsStep,
  },
  {
    id: "usage",
    label: "Usage",
    title: "Set your guardrails",
    blurb: "Daily caps so your AI budget stays in your control.",
    icon: Gauge,
    Component: UsageStep,
  },
  {
    id: "review",
    label: "Review",
    title: "Review & launch",
    blurb: "Confirm everything, then save and go live.",
    icon: ClipboardCheck,
    Component: ReviewStep,
  },
];

type SaveState = "idle" | "saving" | "saved" | "error";

export function OnboardingWizard({
  initialConfig,
  serverFlags,
}: {
  initialConfig: TwinfolioConfig;
  serverFlags: ServerFlags;
}) {
  const router = useRouter();

  const [draft, setDraft] = React.useState<TwinfolioConfig>(initialConfig);
  const [themePayload, setThemePayload] = React.useState<ThemePayload | null>(null);
  const [stepId, setStepId] = React.useState<StepId>("identity");
  const [saveState, setSaveState] = React.useState<SaveState>("idle");
  const [saveError, setSaveError] = React.useState<string | null>(null);
  // Mobile: peek the live preview without leaving the form.
  const [showPreviewMobile, setShowPreviewMobile] = React.useState(false);

  const update = React.useCallback(
    <K extends keyof TwinfolioConfig>(section: K, patch: Partial<TwinfolioConfig[K]>) => {
      setDraft((d) => ({ ...d, [section]: { ...d[section], ...patch } }));
    },
    [],
  );

  const currentIndex = STEPS.findIndex((s) => s.id === stepId);
  const current = STEPS[currentIndex] ?? STEPS[0];
  const isFirst = currentIndex === 0;
  const isLast = currentIndex === STEPS.length - 1;

  // The form pane scrolls independently; jump it back to the top on a step
  // change rather than scrolling the (now non-scrolling) window.
  const formScrollRef = React.useRef<HTMLDivElement>(null);

  const goTo = React.useCallback((id: StepId) => {
    setStepId(id);
    formScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const back = React.useCallback(() => {
    if (currentIndex > 0) goTo(STEPS[currentIndex - 1].id);
  }, [currentIndex, goTo]);

  const next = React.useCallback(() => {
    if (currentIndex < STEPS.length - 1) goTo(STEPS[currentIndex + 1].id);
  }, [currentIndex, goTo]);

  const stepProps: StepProps = {
    draft,
    update,
    themePayload,
    setThemePayload,
    serverFlags,
  };

  const save = React.useCallback(async () => {
    setSaveState("saving");
    setSaveError(null);
    try {
      const configRes = await fetch("/api/config", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(draft),
      });
      if (!configRes.ok) {
        const detail = await safeError(configRes);
        throw new Error(detail ?? `Saving config failed (${configRes.status})`);
      }

      if (themePayload) {
        const themeRes = await fetch("/api/theme", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(themePayload),
        });
        if (!themeRes.ok) {
          const detail = await safeError(themeRes);
          throw new Error(detail ?? `Saving theme failed (${themeRes.status})`);
        }
      }

      setSaveState("saved");
      router.refresh();
      router.push("/");
    } catch (err) {
      setSaveState("error");
      setSaveError(err instanceof Error ? err.message : "Something went wrong while saving.");
    }
  }, [draft, themePayload, router]);

  const StepComponent = current.Component;

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      {/* ── Header: brand + progress stepper ─────────────────────────────── */}
      <header className="bg-background/85 supports-[backdrop-filter]:bg-background/70 z-20 shrink-0 border-b border-border/50 backdrop-blur pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-3 px-4 py-3 md:px-8 md:py-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-full">
                <Sparkles className="size-4" aria-hidden />
              </span>
              <div className="flex min-w-0 flex-col leading-tight">
                <span className="font-heading text-sm font-semibold tracking-tight">Twinfolio</span>
                <span className="text-muted-foreground text-[10px] font-medium tracking-wide uppercase">
                  First-run setup
                </span>
              </div>
            </div>
            <span className="text-muted-foreground text-xs tabular-nums">
              Step {currentIndex + 1} of {STEPS.length}
            </span>
          </div>

          <Stepper
            steps={STEPS}
            currentIndex={currentIndex}
            onJump={(id) => goTo(id)}
          />
        </div>
      </header>

      {/* ── Two-pane body: fills the space between header & footer. Each pane
           owns its own scroll; the page itself never scrolls. ───────────── */}
      <div className="mx-auto grid min-h-0 w-full max-w-[1400px] flex-1 grid-cols-1 md:grid-cols-[minmax(0,560px)_1fr] md:gap-8 md:px-8">
        {/* LEFT: active step form — its own scrollbar (overflow-y-auto). */}
        <main
          ref={formScrollRef}
          className="flex min-h-0 min-w-0 flex-col overflow-y-auto overscroll-contain px-4 py-6 md:py-10"
        >
          <div className="mb-7">
            <h1 className="font-heading text-2xl font-semibold tracking-tight md:text-3xl">
              {current.title}
            </h1>
            <p className="text-muted-foreground mt-1.5 text-sm leading-relaxed">{current.blurb}</p>
          </div>

          <StepComponent {...stepProps} />

          {/* Mobile preview toggle + peek — desktop has the persistent pane. */}
          <div className="mt-10 md:hidden">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowPreviewMobile((v) => !v)}
              className="w-full"
            >
              {showPreviewMobile ? (
                <EyeOff className="size-4" aria-hidden />
              ) : (
                <Eye className="size-4" aria-hidden />
              )}
              {showPreviewMobile ? "Hide preview" : "Preview your site"}
            </Button>
            {showPreviewMobile ? (
              <div className="border-border/60 bg-card mt-4 overflow-hidden rounded-xl border">
                <PreviewPane draft={draft} themePayload={themePayload} />
              </div>
            ) : null}
          </div>
        </main>

        {/* RIGHT: live preview — a fixed region that fills its column and never
             scrolls; the preview itself fills it. Desktop only. */}
        <aside className="bg-muted/20 hidden min-h-0 border-l border-border/50 md:flex md:flex-col md:overflow-hidden">
          <div className="flex min-h-0 flex-1 flex-col p-6">
            <div className="mb-3 flex shrink-0 items-center gap-2">
              <Eye className="text-muted-foreground size-4" aria-hidden />
              <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
                Live preview
              </span>
            </div>
            <div className="border-border/60 bg-card min-h-0 flex-1 overflow-hidden rounded-2xl border shadow-sm">
              <PreviewPane draft={draft} themePayload={themePayload} />
            </div>
          </div>
        </aside>
      </div>

      {/* ── Footer: Back / Next / Finish — pinned to the bottom of the fixed
           column, so it never overlaps the (independently scrolling) form. ─ */}
      <footer className="bg-background/85 supports-[backdrop-filter]:bg-background/70 z-20 shrink-0 border-t border-border/50 backdrop-blur pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex w-full max-w-[1400px] items-center justify-between gap-3 px-4 py-3 md:px-8">
          <Button
            type="button"
            variant="ghost"
            onClick={back}
            disabled={isFirst || saveState === "saving"}
          >
            <ChevronLeft className="size-4" aria-hidden />
            Back
          </Button>

          <div className="flex items-center gap-3">
            {saveState === "error" && saveError ? (
              <span className="text-destructive hidden max-w-xs truncate text-xs sm:inline">
                {saveError}
              </span>
            ) : null}

            {isLast ? (
              <Button
                type="button"
                onClick={save}
                disabled={saveState === "saving" || saveState === "saved"}
                size="lg"
              >
                {saveState === "saving" ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                    Saving…
                  </>
                ) : saveState === "saved" ? (
                  <>
                    <Check className="size-4" aria-hidden />
                    Saved
                  </>
                ) : (
                  <>
                    <Rocket className="size-4" aria-hidden />
                    Finish &amp; save
                  </>
                )}
              </Button>
            ) : (
              <Button type="button" onClick={next} size="lg">
                Next
                <ChevronRight className="size-4" aria-hidden />
              </Button>
            )}
          </div>
        </div>
        {saveState === "error" && saveError ? (
          <div className="mx-auto w-full max-w-[1400px] px-4 pb-2 sm:hidden md:px-8">
            <p className="text-destructive text-xs">{saveError}</p>
          </div>
        ) : null}
      </footer>
    </div>
  );
}

/** Pull a human-readable message out of a failed API response. Never throws. */
async function safeError(res: Response): Promise<string | null> {
  try {
    const data = (await res.json()) as { message?: string; error?: string };
    return data.message ?? data.error ?? null;
  } catch {
    return null;
  }
}

function Stepper({
  steps,
  currentIndex,
  onJump,
}: {
  steps: StepDef[];
  currentIndex: number;
  onJump: (id: StepId) => void;
}) {
  return (
    <ol className="flex items-center gap-1.5 overflow-x-auto pb-0.5 md:gap-2">
      {steps.map((step, i) => {
        const isCurrent = i === currentIndex;
        const isDone = i < currentIndex;
        const Icon = step.icon;
        return (
          <li key={step.id} className="flex min-w-0 flex-1 items-center gap-1.5 md:gap-2">
            <button
              type="button"
              onClick={() => onJump(step.id)}
              aria-current={isCurrent ? "step" : undefined}
              className={cn(
                "group/step focus-visible:ring-ring/40 flex min-w-0 flex-1 items-center gap-2 rounded-full px-2.5 py-1.5 text-left outline-none transition-colors focus-visible:ring-3",
                isCurrent
                  ? "bg-primary/10 text-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors",
                  isCurrent
                    ? "border-primary bg-primary text-primary-foreground"
                    : isDone
                      ? "border-primary/40 bg-primary/15 text-primary"
                      : "border-border bg-background text-muted-foreground",
                )}
              >
                {isDone ? (
                  <Check className="size-3.5" aria-hidden />
                ) : (
                  <Icon className="size-3.5" aria-hidden />
                )}
              </span>
              <span
                className={cn(
                  "hidden truncate text-xs font-medium md:inline",
                  isCurrent && "text-foreground",
                )}
              >
                {step.label}
              </span>
            </button>
            {i < steps.length - 1 ? (
              <span
                aria-hidden
                className={cn(
                  "h-px w-3 shrink-0 md:w-6",
                  isDone ? "bg-primary/40" : "bg-border",
                )}
              />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
