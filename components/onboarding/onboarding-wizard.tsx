"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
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
import { GoLiveStep } from "./steps/golive-step";
import { OnboardingPreview } from "./onboarding-preview";
import { StepSwitcher } from "./step-switcher";
import { SkipToDemo } from "./skip-to-demo";
import { clearStoredDraft, loadStoredDraft, storeDraft } from "./draft-storage";
import { isUnconfigured } from "@/lib/config/is-default";

type StepDef = {
  id: StepId;
  /** i18n key suffix under "onboarding" for this step's label/title/blurb. */
  key: string;
  /** Override the i18n base for label/title/blurb. Defaults to `steps.<key>`
   *  (the shared convention); the Go-live step lives at `golive.*` directly. */
  i18nBase?: string;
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
    key: "identity",
    icon: User,
    preview: false,
    Component: IdentityStep,
  },
  {
    id: "brand",
    key: "brand",
    icon: Palette,
    preview: true,
    Component: BrandStep,
  },
  {
    id: "models",
    key: "models",
    icon: Cpu,
    preview: false,
    Component: ModelsStep,
  },
  {
    id: "usage",
    key: "usage",
    icon: Gauge,
    preview: false,
    Component: UsageStep,
  },
  // Knowledge comes near the end: the interview is the longest, richest step and
  // needs the brain (Models) already chosen — and Review follows it so the owner
  // can test the result before publishing.
  {
    id: "corpus",
    key: "corpus",
    icon: FolderOpen,
    preview: false,
    Component: CorpusStep,
  },
  {
    id: "review",
    key: "review",
    icon: ClipboardCheck,
    preview: true,
    Component: ReviewStep,
  },
  // Go live: publish to GitHub + hand off to Vercel. Its label/title/blurb live
  // at onboarding.golive.* (not the shared steps.<key>.* namespace).
  {
    id: "golive",
    key: "golive",
    i18nBase: "golive",
    icon: Rocket,
    preview: false,
    Component: GoLiveStep,
  },
];

/** The i18n base for a step's label/title/blurb (defaults to `steps.<key>`). */
function stepI18nBase(step: StepDef): string {
  return step.i18nBase ?? `steps.${step.key}`;
}

type SaveState = "idle" | "saving" | "saved" | "error";

export function OnboardingWizard({
  initialConfig,
  serverFlags,
}: {
  initialConfig: TwinfolioConfig;
  serverFlags: ServerFlags;
}) {
  const router = useRouter();
  const t = useTranslations("onboarding");

  // Fresh clone (still the bundled example persona) → start the wizard BLANK so
  // the owner enters THEIR identity rather than editing the demo's. Clear the
  // example's display text — both the persona copy AND the brand/org + links so
  // Step 1's "Representing an organization?" and "Where to find you" expanders
  // open empty (save() re-derives site.name from persona.name when it's left
  // blank, so this is safe). Guardrails reset to the generic schema defaults:
  // the shipped example's carry Lena-specific wording ("outside my research or
  // courses") that would otherwise steer every chat turn of the new owner's twin.
  const startedBlank = isUnconfigured(initialConfig);
  const [draft, setDraft] = React.useState<TwinfolioConfig>(() =>
    startedBlank
      ? {
          ...initialConfig,
          persona: {
            ...initialConfig.persona,
            name: "",
            role: "",
            shortBio: "",
            positioning: "",
            greeting: "",
            avatar: "",
            headline: "",
            subheadline: "",
            heroSubtitle: "",
            composerPlaceholder: "",
            guardrails: [...DEFAULT_CONFIG.persona.guardrails],
          },
          site: {
            ...initialConfig.site,
            name: "",
            logo: "",
            logoStyle: "wordmark",
            social: {},
            // The example's tagline + meta description must never ship on the
            // new owner's site — save() derives fresh ones from name + role.
            tagline: "",
            description: "",
          },
          // Drop the shipped example projects ("The Predictive Mind", …) so a
          // from-scratch twin starts with none, matching the cleared corpus.
          projects: [],
        }
      : initialConfig,
  );
  const [themePayload, setThemePayload] = React.useState<ThemePayload | null>(null);
  const [stepId, setStepId] = React.useState<StepId>("identity");
  // When set, the interview takes over the main area in place (the header stays);
  // null returns to the normal step body.
  const [interviewMode, setInterviewMode] = React.useState<InterviewMode | null>(null);
  const [saveState, setSaveState] = React.useState<SaveState>("idle");
  const [saveError, setSaveError] = React.useState<string | null>(null);
  // Mobile: an Edit | Preview tab swaps the form for the live preview in place
  // (desktop keeps both columns). Resets to "form" on every step change.
  const [mobileView, setMobileView] = React.useState<"form" | "preview">("form");
  // Persona fields the owner has explicitly edited (across step remounts), so
  // name/role auto-derivation never clobbers a hand-written greeting/headline.
  const [touched, setTouched] = React.useState<ReadonlySet<string>>(() => new Set());

  // ── Draft autosave (sessionStorage) ──────────────────────────────────────
  // Restore once on mount (an effect, not the useState initializer — reading
  // storage during render would mismatch the server-rendered HTML), then mirror
  // every change back, debounced. Cleared on a successful save / skip-to-demo.
  const restoredRef = React.useRef(false);
  React.useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    const stored = loadStoredDraft();
    if (!stored) return;
    setDraft(stored.draft);
    if (STEPS.some((s) => s.id === stored.stepId)) setStepId(stored.stepId);
    if (stored.themePayload) setThemePayload(stored.themePayload);
  }, []);
  React.useEffect(() => {
    const id = window.setTimeout(() => storeDraft({ draft, stepId, themePayload }), 500);
    return () => window.clearTimeout(id);
  }, [draft, stepId, themePayload]);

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

  // The in-wizard interview writes to the config store behind the draft's back
  // (scaffolded project records, owner-approved role/bio updates). On close,
  // re-fetch the config and fold those server-side changes into the draft so
  // the Review step's whole-file save doesn't silently revert them. Degrades
  // silently — an offline/gated fetch just leaves the draft untouched.
  const closeInterview = React.useCallback(async () => {
    setInterviewMode(null);
    try {
      const res = await fetch("/api/config");
      if (!res.ok) return;
      const data = (await res.json().catch(() => null)) as { config?: TwinfolioConfig } | null;
      const server = data?.config;
      if (!server) return;
      // Adopt server role/bio only when the interview actually changed them
      // (differs from the mount-time config) AND the owner hasn't typed their
      // own; mark adopted fields touched so name/role derivation keeps them.
      const adoptRole =
        !touched.has("role") && server.persona.role !== initialConfig.persona.role;
      const adoptBio =
        !touched.has("shortBio") && server.persona.shortBio !== initialConfig.persona.shortBio;
      if (adoptRole) markTouched("role");
      if (adoptBio) markTouched("shortBio");
      // The blank-start deliberately cleared the demo projects — don't let them
      // ride back in on the server copy; adopt only what the example never had.
      const exampleSlugs = new Set(initialConfig.projects.map((p) => p.slug));
      const serverProjects = startedBlank
        ? server.projects.filter((p) => !exampleSlugs.has(p.slug))
        : server.projects;
      setDraft((d) => ({
        ...d,
        projects: serverProjects,
        persona: {
          ...d.persona,
          role: adoptRole ? server.persona.role : d.persona.role,
          shortBio: adoptBio ? server.persona.shortBio : d.persona.shortBio,
        },
      }));
    } catch {
      // Network hiccup — keep the draft as-is; the saved config still wins for
      // anything the owner doesn't re-edit before Review.
    }
  }, [initialConfig, touched, markTouched, startedBlank]);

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
  // Review is the save-config step (its primary action writes twinfolio.json
  // then advances to Go-live). Go-live is the terminal step; publish + deploy
  // happen inside the step's own cards, and the footer just exits to the site.
  const isReview = current.id === "review";
  const isGoLive = current.id === "golive";
  const showPreview = current.preview;

  // The form pane scrolls independently; jump it back to the top on a step
  // change rather than scrolling the (now non-scrolling) window.
  const formScrollRef = React.useRef<HTMLDivElement>(null);

  const goTo = React.useCallback((id: StepId) => {
    setStepId(id);
    setMobileView("form"); // each step starts on the Edit tab (mobile)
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

  // Persist the working draft (twinfolio.json + theme). `onSuccess` decides what
  // happens after a clean write — the Review step advances to Go-live (so the
  // published repo contains the owner's edits); the legacy single-finish path
  // navigates to the live site.
  const save = React.useCallback(
    async (onSuccess: "advance" | "site") => {
    const personaName = draft.persona.name.trim();
    // A blank name would persist a config isUnconfigured() still treats as the
    // demo — Finish would then bounce the owner straight back into an EMPTY
    // wizard, looking like their work was erased. Block the save and walk them
    // to the Identity step instead.
    if (!personaName) {
      setSaveState("error");
      setSaveError(t("save.nameRequired"));
      goTo("identity");
      return;
    }
    setSaveState("saving");
    setSaveError(null);
    // The typed "Your story" only ever reaches disk via /api/corpus/provision
    // (it writes content/your-story.md) — and the config save below blanks it.
    // So flush it FIRST: index when the chosen backend's key is present, else
    // saveOnly (a keyless write the owner can index later). Non-blocking — a
    // provision hiccup warns but never stops the config save.
    const seedText = draft.rag.seedText?.trim() ?? "";
    if (seedText) {
      const backend = draft.rag.backend;
      const canIndexSeed =
        backend === "local"
          ? serverFlags.hasOpenRouter
          : backend === "filesearch"
            ? serverFlags.hasGemini
            : false;
      try {
        const seedRes = await fetch("/api/corpus/provision", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(
            canIndexSeed ? { seedText, backend } : { seedText, backend, saveOnly: true },
          ),
        });
        if (!seedRes.ok) {
          toast.warning(t("save.storyNotSaved"));
        } else {
          // Flushed to content/your-story.md — clear the local copy so the
          // Go-live re-save doesn't provision (and re-index) it a second time.
          setDraft((d) => ({ ...d, rag: { ...d.rag, seedText: "" } }));
        }
      } catch {
        toast.warning(t("save.storyNotSaved"));
      }
    }
    // Default the site name to the persona name when the owner never set one.
    // The shipped default ("Twinfolio") is treated as unset — otherwise the
    // first-run fallback never fires and the literal default leaks as the title.
    const trimmedSite = draft.site.name?.trim() ?? "";
    const siteName =
      !trimmedSite || trimmedSite === DEFAULT_CONFIG.site.name ? personaName : trimmedSite;
    // tagline / description / heroSubtitle / composerPlaceholder are generic
    // visitor-facing copy that isn't derived per-keystroke; seed sensible
    // defaults only when still blank (the blank-start cleared the example's, so
    // an untouched run would otherwise ship an empty meta description).
    const personaRole = draft.persona.role.trim();
    const finalDraft: TwinfolioConfig = {
      ...draft,
      site: {
        ...draft.site,
        name: siteName,
        tagline: draft.site.tagline?.trim() || t("save.defaultTagline", { name: personaName }),
        description:
          draft.site.description?.trim() ||
          (personaRole
            ? t("save.defaultDescription", { name: personaName, role: personaRole })
            : t("save.defaultDescriptionNoRole", { name: personaName })),
      },
      // seedText is a transient onboarding→provision channel (it seeds
      // content/your-story.md, flushed above); don't bake the bio into
      // git-tracked config.
      rag: { ...draft.rag, seedText: "" },
      persona: {
        ...draft.persona,
        heroSubtitle:
          draft.persona.heroSubtitle?.trim() || t("save.defaultHeroSubtitle"),
        composerPlaceholder:
          draft.persona.composerPlaceholder?.trim() || t("save.defaultComposerPlaceholder"),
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
        throw new Error(detail ?? t("save.configFailed", { status: configRes.status }));
      }

      if (themePayload) {
        const themeRes = await fetch("/api/theme", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(themePayload),
        });
        if (!themeRes.ok) {
          const detail = await safeError(themeRes);
          throw new Error(detail ?? t("save.themeFailed", { status: themeRes.status }));
        }
      }

      setSaveState("saved");
      // The draft is on disk now — drop the sessionStorage mirror so a later
      // visit never restores a stale copy over fresher admin edits.
      clearStoredDraft();
      router.refresh();
      if (onSuccess === "site") {
        router.push("/");
      } else {
        // Edits are now on disk; reveal the Go-live step so a publish/push picks
        // them up. Reset the button so it reads "Next" / publish-ready again.
        setSaveState("idle");
        goTo("golive");
      }
    } catch (err) {
      setSaveState("error");
      setSaveError(err instanceof Error ? err.message : t("save.genericError"));
    }
    },
    [draft, themePayload, router, t, goTo, serverFlags],
  );

  const StepComponent = current.Component;

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      {interviewMode ? (
        /* In-place interview: it owns the header (Back to setup + End & review)
           and takes over the full surface, returning to the step on close. */
        <InterviewExperience
          variant="embedded"
          name={draft.persona.name?.trim() || t("interview.defaultName")}
          // Feed the DRAFT persona to the interview so its questions are about
          // the owner's real identity (overrides the bundled example in config).
          persona={{
            name: draft.persona.name,
            role: draft.persona.role,
            positioning: draft.persona.positioning,
            guardrails: draft.persona.guardrails.join("\n"),
          }}
          hasOpenRouter={serverFlags.hasOpenRouter}
          hasGemini={serverFlags.hasGemini}
          voiceEnabled={draft.interview.voiceEnabled}
          liveModel={draft.interview.liveModel}
          voiceLanguage={draft.interview.voiceLanguage}
          avatarUrl={draft.persona.avatar}
          defaultMode={interviewMode}
          onClose={() => void closeInterview()}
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
                    {t("header.firstRunSetup")}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <SkipToDemo className="hidden sm:inline-flex" />
                <StepSwitcher
                  steps={STEPS.map((s) => ({
                    id: s.id,
                    label: t(`${stepI18nBase(s)}.label`),
                    icon: s.icon,
                  }))}
                  currentIndex={currentIndex}
                  onJump={(id) => goTo(id as StepId)}
                />
              </div>
            </div>
          </header>

      {/* ── Body: fills the space between header & footer. The preview pane is
           per-step — only the steps that change something visual show it; the
           rest are single-column and centered. Each pane owns its scroll; the
           page itself never scrolls. ──────────────────────────────────────── */}
      <div
        className={cn(
          "relative mx-auto grid min-h-0 w-full max-w-[1400px] flex-1 grid-cols-1",
          showPreview && "md:grid-cols-[minmax(0,560px)_1fr] md:gap-8 md:px-8",
        )}
      >
        {/* Decorative brand mark filling the otherwise-empty right half on
            single-column steps. Soft, faded, behind the form; desktop only and
            inert (aria-hidden + pointer-events-none) so it never affects layout
            or assistive tech. */}
        {!showPreview ? (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-0 -z-10 hidden w-1/2 items-center justify-center overflow-hidden md:flex"
          >
            <Sparkles className="text-primary/[0.04] size-[26rem]" strokeWidth={0.75} />
          </div>
        ) : null}

        {/* LEFT: active step form — its own scrollbar. Single-column steps are
             left-aligned with the header (md:px-8) and width-capped, leaving
             room on the right for art later. On mobile, a top Edit | Preview tab
             swaps this form for a full-height preview (preview steps only); the
             form stays mounted but hidden so scroll/draft state survives. */}
        <main
          ref={formScrollRef}
          className={cn(
            "flex min-h-0 min-w-0 flex-col overflow-y-auto overscroll-contain px-4 py-6 md:py-10",
            !showPreview && "max-w-2xl md:px-8",
            // Mobile "Preview" tab active → the preview sibling takes over; keep
            // the form mounted but out of the layout (desktop always shows it).
            showPreview && mobileView === "preview" && "hidden md:flex",
          )}
        >
          {/* Mobile Edit | Preview tabs — preview steps only; desktop has the
              persistent side pane so it never needs this. */}
          {showPreview ? (
            <div className="mb-7 md:hidden">
              <MobileViewTabs view={mobileView} onChange={setMobileView} />
            </div>
          ) : null}

          <div className="mb-7">
            <h1 className="font-heading text-2xl font-semibold tracking-tight md:text-3xl">
              {t(`${stepI18nBase(current)}.title`)}
            </h1>
            <p className="text-muted-foreground mt-1.5 text-sm leading-relaxed">
              {t(`${stepI18nBase(current)}.blurb`)}
            </p>
          </div>

          <StepComponent {...stepProps} />
        </main>

        {/* MOBILE preview — fills the single column when the Preview tab is
             active; hidden on desktop, which uses the persistent <aside>. */}
        {showPreview ? (
          <section
            className={cn(
              "min-h-0 flex-col px-4 py-6 md:hidden",
              mobileView === "preview" ? "flex" : "hidden",
            )}
          >
            <div className="mb-7">
              <MobileViewTabs view={mobileView} onChange={setMobileView} />
            </div>
            <div className="mb-3 flex shrink-0 items-center justify-end">
              <PreviewModeSwitch mode={previewMode} onChange={setPreviewMode} />
            </div>
            <div className="min-h-0 flex-1 overflow-hidden rounded-xl border border-border">
              <OnboardingPreview draft={draft} themePayload={themePayload} mode={resolvedMode} />
            </div>
          </section>
        ) : null}

        {/* RIGHT: live preview — a fixed region that fills its column and never
             scrolls; the preview itself fills it. Desktop only, preview steps. */}
        {showPreview ? (
          <aside className="hidden min-h-0 md:flex md:flex-col md:overflow-hidden">
            <div className="flex min-h-0 flex-1 flex-col p-6">
              <div className="mb-3 flex shrink-0 items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <Eye className="text-muted-foreground size-4" aria-hidden />
                  <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
                    {t("preview.liveLabel")}
                  </span>
                </span>
                <PreviewModeSwitch mode={previewMode} onChange={setPreviewMode} />
              </div>
              <div className="min-h-0 flex-1 overflow-hidden rounded-xl border border-border">
                <OnboardingPreview draft={draft} themePayload={themePayload} mode={resolvedMode} />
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
            {t("nav.back")}
          </Button>

          <div className="flex items-center gap-3">
            {saveState === "error" && saveError ? (
              <span className="text-destructive hidden max-w-xs truncate text-xs sm:inline">
                {saveError}
              </span>
            ) : null}

            {/* Bail out of setup → straight into the Studio (admin is open in
                local dev; gated in prod). Same `tw_welcomed` cookie as the
                header's "Explore the demo instead", but a developer skipping
                setup wants their /admin, not the public demo. A plain underline
                link keeps it distinct from the ghost Back button and the solid
                primary CTA; it shows on normal mobile and up (the escape hatch
                should never be hard to reach). */}
            <SkipToDemo labelKey="nav.skip" to="/admin" />

            {isReview ? (
              /* Review → write twinfolio.json (+ theme), then reveal Go-live so
                 the published repo carries the owner's edits. */
              <Button
                type="button"
                onClick={() => void save("advance")}
                disabled={saveState === "saving"}
                size="lg"
              >
                {saveState === "saving" ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                    {t("nav.saving")}
                  </>
                ) : (
                  <>
                    <Rocket className="size-4" aria-hidden />
                    {t("nav.saveAndContinue")}
                  </>
                )}
              </Button>
            ) : isGoLive ? (
              /* Terminal step — publish/deploy happen in the step body; the
                 footer re-persists (cheap) and exits to the live site. */
              <Button
                type="button"
                onClick={() => void save("site")}
                disabled={saveState === "saving" || saveState === "saved"}
                size="lg"
              >
                {saveState === "saving" ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                    {t("nav.saving")}
                  </>
                ) : saveState === "saved" ? (
                  <>
                    <Check className="size-4" aria-hidden />
                    {t("nav.saved")}
                  </>
                ) : (
                  <>
                    <Check className="size-4" aria-hidden />
                    {t("nav.finishAndSave")}
                  </>
                )}
              </Button>
            ) : (
              <Button type="button" onClick={next} size="lg">
                {t("nav.next")}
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
  const t = useTranslations("onboarding");
  const opts = [
    { key: "light", icon: Sun, label: t("previewMode.light") },
    { key: "system", icon: Monitor, label: t("previewMode.system") },
    { key: "dark", icon: Moon, label: t("previewMode.dark") },
  ] as const;
  return (
    <div className="border-border/60 bg-background flex items-center gap-0.5 rounded-full border p-0.5">
      {opts.map(({ key, icon: Icon, label }) => (
        <button
          key={key}
          type="button"
          onClick={() => onChange(key)}
          aria-label={t("previewMode.ariaLabel", { mode: label.toLowerCase() })}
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

/** Mobile-only Edit | Preview segmented control. Swaps the form for the live
 *  preview in place (desktop keeps both columns, so it never renders there). */
function MobileViewTabs({
  view,
  onChange,
}: {
  view: "form" | "preview";
  onChange: (v: "form" | "preview") => void;
}) {
  const t = useTranslations("onboarding");
  const tabs = [
    { key: "form", label: t("preview.tabEdit") },
    { key: "preview", label: t("preview.tabPreview") },
  ] as const;
  return (
    <div
      role="tablist"
      aria-label={t("preview.tabsLabel")}
      className="border-border/60 bg-muted/40 grid grid-cols-2 gap-0.5 rounded-full border p-0.5"
    >
      {tabs.map(({ key, label }) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={view === key}
          onClick={() => onChange(key)}
          className={cn(
            "rounded-full px-3 py-1.5 text-sm font-medium transition-colors",
            view === key
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {label}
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
