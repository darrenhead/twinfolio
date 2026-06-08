"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import { Chat, useChat } from "@ai-sdk/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { nanoid } from "nanoid";
import { toast } from "sonner";

import { Hero } from "./hero";
import { Composer } from "./composer";
import { ChatThread } from "./chat-thread";
import { ChatDisclaimer } from "./chat-disclaimer";
import { GradientBackground } from "@/components/layout/gradient-background";
import {
  conversationHref,
  getConversation,
  upsertConversation,
} from "@/lib/conversations/store";

/**
 * Draft identity pushed from the onboarding/admin preview parent into the
 * embedded public site (`?preview=1` iframe). Mirrors the postMessage contract
 * used by {@link PreviewThemeBridge} but carries persona fields instead of a
 * theme. Same-origin only; only ever populated inside a preview iframe.
 */
type PreviewIdentity = {
  name: string;
  heroSubtitle: string;
  avatar: string;
  role: string;
  positioning: string;
  guardrails: string;
};

type ChatSurfaceProps = {
  /** The conversation route param, or null on a fresh new-chat surface. */
  conversationId: string | null;
  /** Persona's full name (drives the hero greeting). */
  name: string;
  /** Public path to a square avatar; empty → monogram. */
  avatar: string;
  /** Big hero subtitle under "Hey, I'm {first}." */
  heroSubtitle: string;
  /** Composer placeholder. */
  composerPlaceholder: string;
  /** First assistant message — currently unused by the surface (the API owns
   *  the streamed greeting); accepted so callers can pass it without churn. */
  greeting: string;
  /** Project-scoped chat: the project slug (sent to /api/chat + persisted). */
  projectSlug?: string;
  /** Project mode hero title (the project name). */
  projectName?: string;
  /** Project mode hero subtitle (the project tagline/description). */
  projectTagline?: string;
  /** Tappable starter prompts shown on the empty state. */
  suggestedPrompts?: string[];
  /** Overrides the internal hero on the empty state (e.g. a rich project header). */
  hero?: ReactNode;
  /**
   * Empty-state layout. "center" (default) vertically centers hero + composer
   * (the home chat). "page" anchors content to the top in a scrollable column
   * (the project landing — a tall rich header above the composer + sources).
   */
  emptyLayout?: "center" | "page";
  /** Extra content under the composer on the empty "page" state (tabs / sources). */
  belowComposer?: ReactNode;
  /** Preview mode (embedded theme-studio iframe): fully interactive, but
   *  ephemeral — no localStorage persistence and no /c/{id} URL swap, so test
   *  chats don't pollute the owner's real history. */
  preview?: boolean;
};

/**
 * The shared chat surface used by both `/` (conversationId = null → a fresh
 * new chat) and `/c/[id]` (conversationId = the route param → that stored
 * conversation). Switching conversations remounts via a `key` on the surface
 * at the page level, so we seed `useChat`'s initial messages on mount from
 * the localStorage store and never re-hydrate in place.
 *
 * Persistence is local-only (no Supabase/auth). On the first send from `/`,
 * we mint an id, swap the URL to /c/{id} via the raw History API (so Next.js
 * doesn't remount the surface mid-stream), and persist after every change.
 */
export function ChatSurface({
  conversationId,
  name,
  avatar,
  heroSubtitle,
  composerPlaceholder,
  greeting,
  projectSlug,
  projectName,
  projectTagline,
  suggestedPrompts,
  hero,
  emptyLayout = "center",
  belowComposer,
  preview = false,
}: ChatSurfaceProps) {
  void greeting; // reserved for a future client-rendered greeting bubble
  const t = useTranslations("chat");
  const prefersReducedMotion = useReducedMotion();

  // Live id — seeded from the prop, bumped to a freshly-minted id on the
  // first send from `/`. Lives in a ref because the persistence effect reads
  // it without wanting to re-create the Chat instance.
  const liveIdRef = useRef<string | null>(conversationId);

  // Preview-only draft identity, postMessaged from the parent (onboarding/admin)
  // into this iframe. Stays null for every normal visitor — only the `preview`
  // path ever populates it (see the effect below), so the public surface is
  // byte-for-byte unchanged when not previewing.
  const [previewIdentity, setPreviewIdentity] = useState<PreviewIdentity | null>(
    null,
  );
  // Mirror into a ref so the once-created transport closure (empty-dep useMemo
  // below) can read the latest draft without re-instantiating the Chat. Synced
  // in an effect (not during render) so the ref write is React-safe.
  const previewIdentityRef = useRef<PreviewIdentity | null>(null);
  useEffect(() => {
    previewIdentityRef.current = previewIdentity;
  }, [previewIdentity]);

  // Preview bridge: when embedded as a `?preview=1` iframe, accept same-origin
  // draft-identity messages and announce readiness so the parent pushes the
  // current draft. Strictly gated to `preview` + same-origin — never wired up
  // for normal visitors. Mirrors components/layout/preview-theme-bridge.tsx.
  useEffect(() => {
    if (!preview) return;
    if (typeof window === "undefined") return;

    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const d = e.data as { type?: string; payload?: PreviewIdentity };
      if (d?.type !== "twinfolio-preview-identity" || !d.payload) return;
      const p = d.payload;
      setPreviewIdentity({
        name: p.name,
        heroSubtitle: p.heroSubtitle,
        avatar: p.avatar,
        role: p.role,
        positioning: p.positioning,
        guardrails: p.guardrails,
      });
    };

    window.addEventListener("message", onMessage);
    // Ask the parent to push the current draft now that we're listening.
    window.parent.postMessage(
      { type: "twinfolio-preview-ready" },
      window.location.origin,
    );
    return () => window.removeEventListener("message", onMessage);
  }, [preview]);

  // Seed initial messages once, at mount, from the store. The page keys the
  // surface by conversationId, so a switch forces a remount + fresh seed.
  const chat = useMemo(() => {
    const seeded = conversationId
      ? (getConversation(conversationId)?.messages ?? [])
      : [];
    return new Chat<UIMessage>({
      messages: seeded,
      // The transport's prepareSendMessagesRequest reads previewIdentityRef at
      // send-time (not during render), so this ref access is safe; the rule
      // can't distinguish the deferred closure from render-time access.
      // eslint-disable-next-line react-hooks/refs
      transport: new DefaultChatTransport({
        api: "/api/chat",
        // Scope the turn to a project when this surface is a portfolio chat.
        // In preview mode only, attach the postMessaged draft persona so the
        // embedded twin chats *as the draft* (read live from the ref). For
        // normal visitors `preview` is false → body is unchanged.
        prepareSendMessagesRequest: ({ messages: m, body }) => {
          // Runs at send-time (not during render), so reading the ref here is
          // safe — the lint rule can't see that this closure executes later.
          const draft = previewIdentityRef.current;
          return {
            body: {
              ...body,
              messages: m,
              projectSlug: projectSlug ?? null,
              ...(preview && draft
                ? {
                    previewPersona: {
                      name: draft.name,
                      role: draft.role,
                      positioning: draft.positioning,
                      guardrails: draft.guardrails,
                    },
                  }
                : {}),
            },
          };
        },
      }),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { messages, sendMessage, status, error, stop } = useChat({ chat });

  const hasConversation = messages.length > 0;

  // Persist to the local store whenever messages change. Skips the empty
  // new-chat state (upsertConversation no-ops on an empty array anyway).
  useEffect(() => {
    if (preview) return; // ephemeral preview — don't persist test chats
    const id = liveIdRef.current;
    if (!id || messages.length === 0) return;
    upsertConversation(id, messages, Date.now(), projectSlug);
  }, [messages, projectSlug, preview]);

  // Surface a 429 (daily limit) as a toast. The AI SDK puts the response
  // body into error.message; the API returns `{ error, resetAt }` on 429.
  const lastToastedRef = useRef<string | null>(null);
  useEffect(() => {
    if (status !== "error" || !error) return;
    if (lastToastedRef.current === error.message) return;
    lastToastedRef.current = error.message;
    const parsed = parseLimitError(error, t);
    if (parsed) toast(parsed.message);
  }, [status, error, t]);

  const handleSend = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    // First send from a fresh `/` chat: mint an id and swap the URL to
    // /c/{id} WITHOUT a Next.js navigation (raw History API) so the surface
    // stays mounted and the stream isn't interrupted. On refresh the browser
    // cold-loads /c/{id} normally.
    // Preview mode stays ephemeral — keep the chat interactive but skip the URL
    // swap + store seed so test chats don't appear in the owner's real history.
    if (liveIdRef.current === null && !preview) {
      const id = nanoid();
      liveIdRef.current = id;
      if (typeof window !== "undefined") {
        const rawReplaceState = History.prototype.replaceState;
        rawReplaceState.call(window.history, null, "", conversationHref({ id, projectSlug }));
      }
      // Seed the store immediately with the user's first turn so the sidebar
      // shows the conversation even before the stream settles.
      upsertConversation(
        id,
        [
          {
            id: `${id}-u0`,
            role: "user",
            parts: [{ type: "text", text: trimmed }],
          },
        ],
        Date.now(),
        projectSlug,
      );
    }

    void sendMessage({ text: trimmed });
  }, [projectSlug, sendMessage, preview]);

  const isProject = Boolean(projectName);
  const heroNode =
    hero ??
    (isProject ? (
      <Hero
        name={name}
        avatar=""
        subtitle={projectTagline ?? ""}
        eyebrow={t("project")}
        title={projectName}
        monogram={monogramOf(projectName ?? "")}
      />
    ) : (
      <Hero
        name={preview && previewIdentity ? previewIdentity.name : name}
        avatar={preview && previewIdentity ? previewIdentity.avatar : avatar}
        subtitle={
          preview && previewIdentity ? previewIdentity.heroSubtitle : heroSubtitle
        }
      />
    ));

  const chipButtons =
    suggestedPrompts && suggestedPrompts.length > 0
      ? suggestedPrompts.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => handleSend(p)}
            className="border-border bg-card/60 text-foreground/80 hover:bg-accent hover:text-accent-foreground rounded-full border px-3.5 py-1.5 text-sm transition-colors"
          >
            {p}
          </button>
        ))
      : null;
  const chipsEl = chipButtons ? (
    <div className="flex flex-wrap justify-center gap-2">{chipButtons}</div>
  ) : null;

  return (
    <main className="relative flex min-h-0 flex-1 flex-col overflow-x-hidden">
      {/* Bloom is part of the empty-state composition — hide it once a
          conversation starts to keep the chat surface clean. */}
      {!hasConversation ? <GradientBackground /> : null}

      <AnimatePresence mode="wait" initial={false}>
        {hasConversation ? (
          <motion.div
            key="conversation"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
            className="absolute inset-0 flex min-h-0 flex-col"
          >
            {/* Top fade — content dissolves into the header instead of
                hard-cutting as it scrolls under the chrome. */}
            <div
              aria-hidden
              className="from-background pointer-events-none absolute inset-x-0 top-0 right-3 z-20 h-10 bg-gradient-to-b from-60% to-transparent backdrop-blur-[2px] [mask-image:linear-gradient(to_bottom,black_55%,transparent)]"
            />

            <ChatThread messages={messages} status={status} />

            {/* Bottom fade — masks the gap between the last line and the
                composer chrome. */}
            <div
              aria-hidden
              className="from-background pointer-events-none absolute inset-x-0 right-3 bottom-0 z-20 h-32 bg-gradient-to-t from-75% to-transparent backdrop-blur-[2px] [mask-image:linear-gradient(to_top,black_70%,transparent)]"
            />

            <div className="relative z-30 mx-auto w-full max-w-3xl px-3 pb-[max(env(safe-area-inset-bottom),12px)] md:px-6 md:pb-4">
              <Composer
                placeholder={composerPlaceholder}
                onSend={handleSend}
                status={status}
                onStop={stop}
              />
              <ChatDisclaimer className="mt-2" />
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="empty"
            initial={false}
            animate={{ opacity: 1, scale: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="absolute inset-0 flex min-h-0 flex-col"
          >
            {emptyLayout === "page" ? (
              /* PAGE: top-anchored, left-aligned, scrollable — a rich header
                 above the composer + (optionally) sources below it. */
              <div className="relative z-10 mx-auto w-full max-w-3xl flex-1 overflow-y-auto px-4 py-8 sm:px-6 md:py-10">
                <div className="flex flex-col gap-8">
                  {heroNode}
                  <div className="flex w-full flex-col gap-4">
                    <Composer
                      placeholder={composerPlaceholder}
                      onSend={handleSend}
                      status={status}
                      onStop={stop}
                      autoFocus
                    />
                    {chipButtons ? (
                      <div className="flex flex-wrap gap-2">{chipButtons}</div>
                    ) : null}
                    <ChatDisclaimer />
                  </div>
                  {belowComposer}
                </div>
              </div>
            ) : (
              <>
                {/* DESKTOP: hero + composer centered. */}
                <div className="relative z-10 mx-auto hidden w-full max-w-2xl flex-1 flex-col items-center justify-center gap-8 px-4 py-12 sm:px-6 md:flex">
                  {heroNode}
                  <div className="flex w-full flex-col gap-4">
                    <Composer
                      placeholder={composerPlaceholder}
                      onSend={handleSend}
                      status={status}
                      onStop={stop}
                      autoFocus
                    />
                    {chipsEl}
                    <ChatDisclaimer />
                  </div>
                </div>

                {/* MOBILE: hero centered, composer sticky-bottom. */}
                <div className="relative z-10 flex flex-1 flex-col md:hidden">
                  <div className="flex flex-1 flex-col items-center justify-center gap-6 px-4">
                    {heroNode}
                    {chipsEl}
                  </div>
                  <div className="flex flex-col gap-3 px-3 pb-[max(env(safe-area-inset-bottom),12px)]">
                    <Composer
                      placeholder={composerPlaceholder}
                      onSend={handleSend}
                      status={status}
                      onStop={stop}
                    />
                    <ChatDisclaimer />
                  </div>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

/** Up-to-two-letter monogram from a project name ("Atlas Analytics" → "AA"). */
function monogramOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
}

/**
 * Parses the AI SDK's stringified error into a friendly limit message. The
 * API returns `{ error, resetAt }` on a 429; anything else falls back to a
 * generic copy so the toast still reads cleanly.
 */
function parseLimitError(
  err: Error,
  t: ReturnType<typeof useTranslations>,
): { message: string } | null {
  try {
    const parsed = JSON.parse(err.message) as {
      error?: string;
      resetAt?: string;
    };
    if (typeof parsed.error === "string") {
      const reset = formatResetTime(parsed.resetAt, t);
      return {
        message: reset
          ? t("limit.withReset", { error: parsed.error, reset })
          : parsed.error,
      };
    }
  } catch {
    /* not JSON — likely a network / model error */
  }
  return { message: t("genericError") };
}

function formatResetTime(
  iso: string | undefined,
  t: ReturnType<typeof useTranslations>,
): string | null {
  if (!iso) return null;
  const ms = new Date(iso).getTime() - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return null;
  const hours = Math.round(ms / (1000 * 60 * 60));
  if (hours < 1) return t("resetTime.lessThanAnHour");
  if (hours === 1) return t("resetTime.oneHour");
  if (hours < 24) return t("resetTime.hours", { hours });
  const days = Math.round(hours / 24);
  return days === 1 ? t("resetTime.oneDay") : t("resetTime.days", { days });
}
