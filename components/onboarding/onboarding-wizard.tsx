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
  Monitor,
  Moon,
  Rocket,
  Sparkles,
  Sun,
  type LucideIcon,
  User,
  Palette,
  FolderOpen,
  Cpu,
  Gauge,
  ClipboardCheck,
} from "lucide-react";

import { DEFAULT_CONFIG, type TwinfolioConfig } from "@/lib/config/schema";
import type { ThemeMode, ThemePayload } from "@/lib/theme/schema";
import type { InterviewMode } from "@/lib/interview/types";
import { applyThemeToDocument } from "@/lib/theme/apply-theme";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { InterviewExperience } from "@/components/interview/interview-experience";

import type { ServerFlags, StepId, StepProps } from "./types";
import { IdentityStep } from "./steps/identity-step";
import { BrandStep } from "./steps/brand-step";
import { CorpusStep } from "./steps/corpus-step";
import { ModelsStep } from "./steps/models-step";
import { UsageStep } from "./steps/usage-step";
import { ReviewStep } from "./steps/review-step";
import { PreviewPane } from "./preview-pane";
import { StepSwitcher } from "./step-switcher";

type StepDef = {
  id: StepId;
  label: string;
  title: string;
  blurb: string;
  icon: LucideIcon;
  /** Show the live site preview pane alongside this step. Only the steps that
   *  change something visual (Brand's theme, the final Review) earn it — the
   *  rest stay single-column and calm. */
  preview: boolean;
  Component: React.ComponentType<StepProps>;
};

const STEPS: StepDef[] = [
  {
    id: "identity",
    label: "Identity",
    title: "Who is your twin?",
    blurb: "Just your name and role — your twin fills in the rest.",
    icon: User,
    preview: false,
    Component: IdentityStep,
  },
  {
    id: "brand",
    label: "Brand",
    title: "Make it yours",
    blurb: "Pick a look — it previews across the whole page. Links are optional.",
    icon: Palette,
    preview: true,
    Component: BrandStep,
  },
  {
    id: "models",
    label: "Models",
    title: "Choose the brain",
    blurb: "Pick the model your twin replies with — and cheap / balanced / best presets.",
    icon: Cpu,
    preview: false,
    Component: ModelsStep,
  },
  {
    id: "usage",
    label: "Usage",
    title: "Set your guardrails",
    blurb: "Daily caps so your AI budget stays in your control.",
    icon: Gauge,
    preview: false,
    Component: UsageStep,
  },
  // Memory comes near the end: the interview is the longest, richest step and
  // needs the brain (Models) already chosen — and Review follows it so the owner
  // can test the result before publishing.
  {
    id: "corpus",
    label: "Memory",
    title: "Give it your story",
    blurb: "Let your twin interview you — or paste / upload a few things. You can skip this.",
    icon: FolderOpen,
    preview: false,
    Component: CorpusStep,
  },
  {
    id: "review",
    label: "Review",
    title: "Review & launch",
    blurb: "Confirm everything, then save and go live.",
    icon: ClipboardCheck,
    preview: true,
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
  // When set, the interview takes over the main area in place (the header stays);
  // null returns to the normal step body.
  const [interviewMode, setInterviewMode] = React.useState<InterviewMode | null>(null);
  const [saveState, setSaveState] = React.useState<SaveState>("idle");
  const [saveError, setSaveError] = React.useState<string | null>(null);
  // Mobile: peek the live preview without leaving the form.
  const [showPreviewMobile, setShowPreviewMobile] = React.useState(false);
  // Persona fields the owner has explicitly edited (across step remounts), so
  // name/role auto-derivation never clobbers a hand-written greeting/headline.
  const [touched, setTouched] = React.useState<ReadonlySet<string>>(() => new Set());

  const update = React.useCallback(
    <K extends keyof TwinfolioConfig>(section: K, patch: Partial<TwinfolioConfig[K]>) => {
      setDraft((d) => ({ ...d, [section]: { ...d[section], ...patch } }));
    },
    [],
  );

  const markTouched = React.useCallback((key: string) => {
    setTouched((prev) => (prev.has(key) ? prev : new Set(prev).add(key)));
  }, []);

  const startInterview = React.useCallback((mode: InterviewMode) => {
    setInterviewMode(mode);
  }, []);

  // Preview mode: light / dark / system (follows the OS). Lets the owner check
  // their theme in both modes without leaving setup.
  const [previewMode, setPreviewMode] = React.useState<"light" | "dark" | "system">("system");
  const systemDark = useSystemDark();
  const resolvedMode: ThemeMode =
    previewMode === "system" ? (systemDark ? "dark" : "light") : previewMode;

  // Live whole-page theme: a chosen preset re-themes the ENTIRE /welcome surface
  // (not just the preview) in the resolved mode. With no chosen theme we respect
  // the saved/default theme and only toggle its light/dark for the preview.
  // Either way, cleanup restores the original on unmount / change.
  React.useEffect(() => {
    if (typeof document === "undefined") return;
    if (themePayload) {
      return applyThemeToDocument(themePayload, resolvedMode);
    }
    const root = document.documentElement;
    const hadDark = root.classList.contains("dark");
    if (resolvedMode === "dark") root.classList.add("dark");
    else root.classList.remove("dark");
    return () => {
      if (hadDark) root.classList.add("dark");
      else root.classList.remove("dark");
    };
  }, [themePayload, resolvedMode]);

  const currentIndex = STEPS.findIndex((s) => s.id === stepId);
  const current = STEPS[currentIndex] ?? STEPS[0];
  const isFirst = currentIndex === 0;
  const isLast = currentIndex === STEPS.length - 1;
  const showPreview = current.preview;

  // The form pane scrolls independently; jump it back to the top on a step
  // change rather than scrolling the (now non-scrolling) window.
  const formScrollRef = React.useRef<HTMLDivElement>(null);

  const goTo = React.useCallback((id: StepId) => {
    setStepId(id);
    setShowPreviewMobile(false); // each step starts with the mobile peek collapsed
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
    touched,
    markTouched,
    startInterview,
  };

  const save = React.useCallback(async () => {
    setSaveState("saving");
    setSaveError(null);
    // Default the site name to the persona name when the owner never set one.
    // The shipped default ("Twinfolio") is treated as unset — otherwise the
    // first-run fallback never fires and the literal default leaks as the title.
    const trimmedSite = draft.site.name?.trim() ?? "";
    const personaName = draft.persona.name.trim();
    const siteName =
      (!trimmedSite || trimmedSite === DEFAULT_CONFIG.site.name) && personaName
        ? personaName
        : trimmedSite || DEFAULT_CONFIG.site.name;
    // heroSubtitle / composerPlaceholder are generic visitor-facing copy that
    // isn't derived per-keystroke; seed sensible defaults only when still blank.
    const finalDraft: TwinfolioConfig = {
      ...draft,
      site: { ...draft.site, name: siteName },
      // seedText is a transient onboarding→provision channel (it seeds
      // content/your-story.md); don't bake the bio into git-tracked config.
      rag: { ...draft.rag, seedText: "" },
      persona: {
        ...draft.persona,
        heroSubtitle:
          draft.persona.heroSubtitle?.trim() ||
          "Ask me about my work, my taste, or what I'm building.",
        composerPlaceholder:
          draft.persona.composerPlaceholder?.trim() || "What would you like to know?",
      },
    };
    try {
      const configRes = await fetch("/api/config", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(finalDraft),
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
      {interviewMode ? (
        /* In-place interview: it owns the header (Back to setup + End & review)
           and takes over the full surface, returning to the step on close. */
        <InterviewExperience
          variant="embedded"
          name={draft.persona.name?.trim() || "your twin"}
          hasOpenRouter={serverFlags.hasOpenRouter}
          hasGemini={serverFlags.hasGemini}
          voiceEnabled={draft.interview.voiceEnabled}
          liveModel={draft.interview.liveModel}
          voiceLanguage={draft.interview.voiceLanguage}
          avatarUrl={draft.persona.avatar}
          defaultMode={interviewMode}
          onClose={() => setInterviewMode(null)}
        />
      ) : (
        <>
          {/* ── Header: brand + compact step switcher. ───────────────────── */}
          <header className="bg-background/85 supports-[backdrop-filter]:bg-background/70 z-20 shrink-0 backdrop-blur pt-[env(safe-area-inset-top)]">
            <div className="mx-auto flex w-full max-w-[1400px] items-center justify-between gap-3 px-4 py-3 md:px-8 md:py-4">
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
              <StepSwitcher
                steps={STEPS}
                currentIndex={currentIndex}
                onJump={(id) => goTo(id as StepId)}
              />
            </div>
          </header>

      {/* ── Body: fills the space between header & footer. The preview pane is
           per-step — only the steps that change something visual show it; the
           rest are single-column and centered. Each pane owns its scroll; the
           page itself never scrolls. ──────────────────────────────────────── */}
      <div
        className={cn(
          "mx-auto grid min-h-0 w-full max-w-[1400px] flex-1 grid-cols-1",
          showPreview && "md:grid-cols-[minmax(0,560px)_1fr] md:gap-8 md:px-8",
        )}
      >
        {/* LEFT: active step form — its own scrollbar. Single-column steps are
             left-aligned with the header (md:px-8) and width-capped, leaving
             room on the right for art later. */}
        <main
          ref={formScrollRef}
          className={cn(
            "flex min-h-0 min-w-0 flex-col overflow-y-auto overscroll-contain px-4 py-6 md:py-10",
            !showPreview && "max-w-2xl md:px-8",
          )}
        >
          <div className="mb-7">
            <h1 className="font-heading text-2xl font-semibold tracking-tight md:text-3xl">
              {current.title}
            </h1>
            <p className="text-muted-foreground mt-1.5 text-sm leading-relaxed">{current.blurb}</p>
          </div>

          <StepComponent {...stepProps} />

          {/* Mobile preview toggle + peek — desktop has the persistent pane. */}
          {showPreview ? (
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
                <div className="mt-4 h-[28rem] overflow-hidden rounded-xl">
                  <PreviewPane draft={draft} />
                </div>
              ) : null}
            </div>
          ) : null}
        </main>

        {/* RIGHT: live preview — a fixed region that fills its column and never
             scrolls; the preview itself fills it. Desktop only, preview steps. */}
        {showPreview ? (
          <aside className="hidden min-h-0 md:flex md:flex-col md:overflow-hidden">
            <div className="flex min-h-0 flex-1 flex-col p-6">
              <div className="mb-3 flex shrink-0 items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <Eye className="text-muted-foreground size-4" aria-hidden />
                  <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
                    Live preview
                  </span>
                </span>
                <PreviewModeSwitch mode={previewMode} onChange={setPreviewMode} />
              </div>
              <div className="min-h-0 flex-1 overflow-hidden">
                <PreviewPane draft={draft} />
              </div>
            </div>
          </aside>
        ) : null}
      </div>

      {/* ── Footer: Back / Next / Finish — pinned to the bottom of the fixed
           column, so it never overlaps the (independently scrolling) form. ─ */}
      <footer className="bg-background/85 supports-[backdrop-filter]:bg-background/70 z-20 shrink-0 backdrop-blur pb-[env(safe-area-inset-bottom)]">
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
        </>
      )}
    </div>
  );
}

/** Subscribe to the OS color-scheme via useSyncExternalStore (no setState-in-
 *  effect; SSR-safe with a `false` server snapshot). */
function subscribeSystemDark(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
function getSystemDark(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches;
}
function useSystemDark(): boolean {
  return React.useSyncExternalStore(subscribeSystemDark, getSystemDark, () => false);
}

/** Light / System / Dark segmented control for the preview. */
function PreviewModeSwitch({
  mode,
  onChange,
}: {
  mode: "light" | "dark" | "system";
  onChange: (m: "light" | "dark" | "system") => void;
}) {
  const opts = [
    { key: "light", icon: Sun, label: "Light" },
    { key: "system", icon: Monitor, label: "System" },
    { key: "dark", icon: Moon, label: "Dark" },
  ] as const;
  return (
    <div className="border-border/60 bg-background flex items-center gap-0.5 rounded-full border p-0.5">
      {opts.map(({ key, icon: Icon, label }) => (
        <button
          key={key}
          type="button"
          onClick={() => onChange(key)}
          aria-label={`Preview in ${label.toLowerCase()} mode`}
          aria-pressed={mode === key}
          title={label}
          className={cn(
            "flex size-7 items-center justify-center rounded-full transition-colors",
            mode === key
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Icon className="size-3.5" aria-hidden />
        </button>
      ))}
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
