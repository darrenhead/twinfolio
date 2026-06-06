// ─────────────────────────────────────────────────────────────────────────────
// live-session.ts — client orchestrator for the Gemini Live voice interview.
// (No "use client" directive: this is a browser-only utility module, not a
// component. It must be imported ONLY from client components — it pulls in the
// @google/genai web build + Web Audio APIs. The directive is unnecessary here
// and trips the TS plugin's "props must be serializable" heuristic.)
//
// Ties together the three moving parts of a voice call:
//   1. Auth     — POST /api/interview/token mints a short-lived ephemeral token
//                 (server-side, same-origin) that the browser uses as its apiKey.
//   2. Transport— @google/genai's `ai.live.connect` opens the WebSocket session
//                 to Gemini Live (Next serves the package's web build here).
//   3. Audio    — MicCapture streams 16 kHz PCM16 up; AudioPlayer plays the
//                 model's 24 kHz PCM16 back gaplessly, with barge-in support.
//
// Reliability (per the Live API best-practices docs):
//   - contextWindowCompression lifts the ~15-min audio-session cap so a long
//     interview isn't truncated mid-conversation.
//   - sessionResumption emits resumption handles; on a GoAway or an unexpected
//     close we transparently reconnect with the latest handle, re-using the
//     already-running mic — the conversation continues seamlessly.
//
// Defensive throughout: optional chaining everywhere; a per-session generation
// counter so a stale session's late callbacks (after a reconnect) are ignored.
// ─────────────────────────────────────────────────────────────────────────────

import { GoogleGenAI, Modality } from "@google/genai";
import type { LiveServerMessage, Session } from "@google/genai";

import { MicCapture, AudioPlayer } from "@/lib/interview/audio";
import {
  END_INTERVIEW_TOOL,
  END_INTERVIEW_TOOL_NAME,
  READ_URL_TOOL_NAME,
  type EphemeralTokenResponse,
  type LiveUsage,
  type ProjectScope,
  type TranscriptEntry,
  type TranscriptRole,
} from "@/lib/interview/types";
import { READ_URL_TOOL } from "@/lib/interview/live-tools";

/** Connection lifecycle states surfaced to the UI. `paused` = the owner
 *  suspended the call (socket closed, mic held); resume() reconnects it. */
export type LiveSessionState = "connecting" | "live" | "paused" | "closed" | "error";

/** Callbacks the host UI provides to observe the call. */
export type LiveSessionOptions = {
  /** A transcript line was finalized (a turn or a transcription segment ended). */
  onTranscript: (entry: TranscriptEntry) => void;
  /** A transcript line grew — `text` is the full in-progress line for `role`. */
  onPartial: (role: TranscriptRole, text: string) => void;
  /** Latest cumulative usage snapshot from the model (never summed). */
  onUsage: (usage: LiveUsage) => void;
  /** Connection state transitions. */
  onStateChange: (state: LiveSessionState) => void;
  /** A user-presentable error message. */
  onError: (message: string) => void;
  /** The twin called the end_interview tool — the host should end + review. */
  onEndRequested?: () => void;
  /** Transient tool activity for the UI (e.g. "Reading example.com…"); null clears it. */
  onActivity?: (label: string | null) => void;
  /** BCP-47 spoken language for this session (e.g. "ja-JP"). Empty = English. */
  language?: string;
  /** When set, the interview is scoped to one project — sent in the token
   *  request body so the server tailors the Live system instruction to it. */
  projectScope?: ProjectScope;
};

/** Endpoint that mints the ephemeral Live token (same-origin POST). */
const TOKEN_ENDPOINT = "/api/interview/token";

/** Max transparent reconnects (GoAway / dropped socket) for one call. */
const MAX_RECONNECTS = 3;

/** Sent once the session is ready so the TWIN speaks first. Without it the model
 *  waits for the user (and you wait for it → silent standoff), and the idle Live
 *  session gets closed by the server. */
const KICKOFF =
  "Let's begin. In one or two sentences, introduce this — that you're here to gather enough about me and my projects to represent me well, and that it'll be a handful of questions — then ask your first question.";

/**
 * Orchestrates a single Gemini Live voice interview from the browser.
 *
 * Usage:
 * ```ts
 * const live = new LiveInterviewSession({ onTranscript, onPartial, onUsage, onStateChange, onError });
 * await live.start();   // call from a user gesture (mic + autoplay policies)
 * live.setMuted(true);  // toggle the mic
 * await live.stop();    // end the call and release resources
 * ```
 */
export class LiveInterviewSession {
  private readonly opts: LiveSessionOptions;

  private session: Session | null = null;
  private mic: MicCapture | null = null;
  private player: AudioPlayer | null = null;

  private state: LiveSessionState = "closed";
  private stopped = false;
  /** True between pause() and resume(): the socket is closed but the call is
   *  only suspended, not ended. */
  private paused = false;
  /** The mute state captured at pause() time, restored on resume() so a pause
   *  never silently clears the owner's explicit mute. */
  private wasMuted = false;

  // Per-session generation: a reconnect bumps it so the prior session's late
  // onmessage/onclose/onerror callbacks become no-ops.
  private sessionGen = 0;
  private reconnecting = false;
  private reconnectAttempts = 0;
  /** Latest resumable handle from the server (for transparent reconnects). */
  private resumptionHandle: string | null = null;

  // In-progress transcript buffers. We accumulate streamed transcription deltas
  // per role and finalize on `finished` or `turnComplete`.
  private userBuffer = "";
  private twinBuffer = "";

  /** Send the kickoff turn on the next setupComplete (initial connect only — a
   *  reconnect resumes the conversation, so it must not re-introduce). */
  private kickoffPending = false;

  constructor(opts: LiveSessionOptions) {
    this.opts = opts;
  }

  /** Current connection state. */
  getState(): LiveSessionState {
    return this.state;
  }

  /** User microphone amplitude (≈0..1 RMS) for the orb. 0 when muted/idle. */
  inputLevel(): number {
    return this.mic?.getLevel() ?? 0;
  }

  /** Twin playback amplitude (≈0..1 RMS) for the orb. 0 when silent. */
  outputLevel(): number {
    return this.player?.getLevel() ?? 0;
  }

  /**
   * Start the call: open the Live session and begin streaming the mic. Should be
   * invoked from a user gesture so the browser permits mic access and audio
   * playback. Safe against double-start.
   */
  async start(): Promise<void> {
    if (this.session || this.state === "connecting" || this.state === "live") {
      return;
    }

    this.stopped = false;
    this.paused = false;
    this.reconnectAttempts = 0;
    this.resumptionHandle = null;
    this.kickoffPending = true;
    this.resetBuffers();
    this.setState("connecting");

    this.player = new AudioPlayer();

    try {
      await this.openSession(null);
    } catch (err) {
      this.fail(err, "Could not start the voice session. Please try again.");
      return;
    }

    // A stop() that landed mid-connect already tore us down.
    if (this.stopped) {
      await this.stop();
      return;
    }

    // Begin capturing the mic and forwarding chunks to the CURRENT session (the
    // closure reads this.session, so a reconnect transparently re-points it).
    try {
      this.mic = new MicCapture();
      await this.mic.start((base64Pcm16) => {
        const session = this.session;
        if (!session) return;
        try {
          session.sendRealtimeInput({
            audio: { data: base64Pcm16, mimeType: "audio/pcm;rate=16000" },
          });
        } catch {
          // A send during a reconnect/close window can throw; ignore.
        }
      });
    } catch (err) {
      this.fail(err, "Microphone access was blocked. Allow the mic and try again.");
    }
  }

  /**
   * Mute or unmute the microphone. The session stays live; muting simply stops
   * audio reaching the model.
   */
  setMuted(value: boolean): void {
    this.mic?.setMuted(value);
  }

  /** Whether the mic is currently muted. */
  isMuted(): boolean {
    return this.mic?.isMuted() ?? false;
  }

  /** Whether the call is currently suspended (between pause() and resume()). */
  isPaused(): boolean {
    return this.paused;
  }

  /**
   * Suspend the call: close the Live socket so nothing is heard, said, or billed
   * while paused, but KEEP the mic, the player, and the latest resumption handle
   * so resume() can reconnect and continue the same conversation. Flushes the
   * in-progress lines (a pause naturally ends the current utterance) so the
   * transcript stays clean and nothing is lost if the owner ends from here.
   * Only meaningful from a live call; a no-op otherwise.
   */
  pause(): void {
    if (this.state !== "live") return;
    this.paused = true;
    this.wasMuted = this.mic?.isMuted() ?? false;
    // Bump the generation so the closing session's onclose/onmessage become
    // no-ops — in particular onclose must NOT trigger a reconnect here.
    this.sessionGen += 1;

    const session = this.session;
    this.session = null;
    try {
      session?.close();
    } catch {
      /* already closed */
    }
    this.mic?.setMuted(true);
    this.player?.clear();
    this.finalize("you");
    this.finalize("twin");
    this.setState("paused");
  }

  /**
   * Resume a paused call: reconnect with the latest resumption handle (continuing
   * the same conversation) and restore the mic to its pre-pause mute state. If no
   * handle ever arrived (paused in the first moments), reconnect fresh and have
   * the twin re-introduce. No-op unless paused.
   */
  async resume(): Promise<void> {
    if (!this.paused) return;
    this.paused = false;
    this.setState("connecting");
    this.player?.clear();
    // No resumption handle yet → a brand-new session; nudge the twin to reopen.
    this.kickoffPending = !this.resumptionHandle;
    try {
      await this.openSession(this.resumptionHandle);
    } catch (err) {
      this.fail(err, "Couldn't resume the voice session. Please try again.");
      return;
    }
    // A stop() that landed mid-reconnect already tore us down.
    if (this.stopped) {
      await this.stop();
      return;
    }
    // onopen flips the state back to "live"; restore the owner's mute choice.
    this.mic?.setMuted(this.wasMuted);
  }

  /**
   * End the call and release every resource. Idempotent — safe to call more than
   * once and safe to call mid-connect.
   */
  async stop(): Promise<void> {
    this.stopped = true;
    this.paused = false;
    this.sessionGen += 1; // invalidate any in-flight session callbacks

    const session = this.session;
    this.session = null;
    if (session) {
      try {
        session.close();
      } catch {
        /* already closed */
      }
    }

    const mic = this.mic;
    this.mic = null;
    if (mic) {
      try {
        await mic.stop();
      } catch {
        /* ignore */
      }
    }

    const player = this.player;
    this.player = null;
    if (player) {
      try {
        await player.close();
      } catch {
        /* ignore */
      }
    }

    // Flush any in-progress line BEFORE clearing buffers, so a user answer or
    // twin question still streaming when the call ends isn't lost from the
    // transcript (and therefore the saved corpus).
    this.finalize("you");
    this.finalize("twin");
    this.resetBuffers();
    // Don't clobber a terminal "error" state with "closed".
    if (this.state !== "error") this.setState("closed");
  }

  // ── internals ──────────────────────────────────────────────────────────────

  /**
   * Open (or re-open) a Live session. Mints a fresh token, connects, and wires
   * callbacks guarded by a generation token so a stale session can't fire into a
   * newer one. Pass a resumption `handle` to continue a prior session.
   */
  private async openSession(resumeHandle: string | null): Promise<void> {
    const gen = ++this.sessionGen;

    const tokenRes = await this.mintToken();
    if (this.stopped || gen !== this.sessionGen) return;

    const ai = new GoogleGenAI({
      apiKey: tokenRes.token,
      httpOptions: { apiVersion: "v1alpha" },
    });

    const session = await ai.live.connect({
      model: tokenRes.model,
      callbacks: {
        onopen: () => {
          if (gen !== this.sessionGen || this.stopped) return;
          this.setState("live");
        },
        onmessage: (message: LiveServerMessage) => {
          if (gen !== this.sessionGen) return;
          this.handleMessage(message);
        },
        onerror: (event: ErrorEvent) => {
          if (gen !== this.sessionGen) return;
          const msg = event?.message || "The voice connection hit an error.";
          this.fail(new Error(msg), msg);
        },
        onclose: () => {
          if (gen !== this.sessionGen) return;
          this.onSessionClosed();
        },
      },
      config: {
        responseModalities: [Modality.AUDIO],
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: tokenRes.voiceName } },
          ...(tokenRes.language ? { languageCode: tokenRes.language } : {}),
        },
        // Same tools the token declares — end_interview (wrap up) + read_url
        // (fetch a shared link). Must match the token's constraints (locked shape).
        tools: [END_INTERVIEW_TOOL, READ_URL_TOOL],
        // Mirror the token's locked constraints (the token caps the session).
        contextWindowCompression: { slidingWindow: {} },
        sessionResumption: resumeHandle ? { handle: resumeHandle } : {},
      },
    });

    // A newer session (or a stop()) raced us — discard this one.
    if (gen !== this.sessionGen || this.stopped) {
      try {
        session.close();
      } catch {
        /* ignore */
      }
      return;
    }
    this.session = session;
  }

  /** Handle a remote/natural close: transparently reconnect if we can. */
  private onSessionClosed(): void {
    if (this.stopped || this.reconnecting || this.state === "error") return;
    if (this.resumptionHandle && this.reconnectAttempts < MAX_RECONNECTS) {
      void this.reconnect();
    } else {
      this.setState("closed");
    }
  }

  /**
   * Re-open the session with the latest resumption handle, keeping the mic and
   * player alive so the call continues seamlessly. Capped at MAX_RECONNECTS.
   */
  private async reconnect(): Promise<void> {
    if (this.reconnecting || this.stopped) return;
    this.reconnecting = true;
    this.reconnectAttempts += 1;
    this.setState("connecting");

    const old = this.session;
    this.session = null;
    try {
      old?.close();
    } catch {
      /* ignore */
    }
    // Drop any queued model audio from the dead session.
    this.player?.clear();

    try {
      await this.openSession(this.resumptionHandle);
      // onopen flips state back to "live".
    } catch (err) {
      this.fail(err, "Lost the voice connection and couldn't reconnect.");
    } finally {
      this.reconnecting = false;
    }
  }

  /** Trigger the twin's opening turn — a text turn yields a spoken response. */
  private sendKickoff(): void {
    try {
      this.session?.sendClientContent({
        turns: [{ role: "user", parts: [{ text: KICKOFF }] }],
        turnComplete: true,
      });
    } catch {
      /* session not ready / already closed — harmless */
    }
  }

  /** POST the token endpoint same-origin (cookies included) and validate it. */
  private async mintToken(): Promise<EphemeralTokenResponse> {
    const res = await fetch(TOKEN_ENDPOINT, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        language: this.opts.language ?? "",
        // The server validates the slug against config.projects; we send it on
        // every (re)connect so a resumed session keeps the same scope.
        ...(this.opts.projectScope ? { projectScope: this.opts.projectScope } : {}),
      }),
    });

    if (!res.ok) {
      let detail = "";
      try {
        const body = (await res.json()) as { error?: string };
        detail = body?.error ? `: ${body.error}` : "";
      } catch {
        /* non-JSON error body */
      }
      throw new Error(`Token request failed (${res.status})${detail}`);
    }

    const data = (await res.json()) as Partial<EphemeralTokenResponse>;
    if (!data?.token || !data?.model || !data?.voiceName) {
      throw new Error("Token response was missing required fields.");
    }
    return {
      token: data.token,
      model: data.model,
      voiceName: data.voiceName,
      language: data.language ?? "",
      expiresAt: data.expiresAt ?? "",
    };
  }

  /**
   * Handle one server message: route output audio to playback, accumulate
   * transcription deltas into the live transcript, honor barge-in, capture
   * resumption handles / GoAway, and forward usage. Every field access is
   * optional — the SDK may omit any of these.
   */
  private handleMessage(message: LiveServerMessage): void {
    if (!message) return;

    // Once the session is ready, nudge the twin to open the conversation.
    if (message.setupComplete && this.kickoffPending) {
      this.kickoffPending = false;
      this.sendKickoff();
    }

    const content = message.serverContent;

    // 1. Barge-in: the user interrupted — flush queued model audio FIRST, so any
    //    audio carried in this same message belongs to the post-interrupt state.
    if (content?.interrupted) {
      this.player?.clear();
    }

    // 2. Output audio → playback queue.
    const audio = message.data;
    if (audio) {
      this.player?.enqueue(audio);
    }

    // 3. User speech → "you" line.
    const inputTx = content?.inputTranscription;
    const inputText = inputTx?.text;
    if (typeof inputText === "string" && inputText.length > 0) {
      this.userBuffer += inputText;
      this.opts.onPartial("you", this.userBuffer);
    }
    if (inputTx?.finished) {
      this.finalize("you");
    }

    // 4. Twin speech → "twin" line.
    const outputTx = content?.outputTranscription;
    const outputText = outputTx?.text;
    if (typeof outputText === "string" && outputText.length > 0) {
      this.twinBuffer += outputText;
      this.opts.onPartial("twin", this.twinBuffer);
    }
    if (outputTx?.finished) {
      this.finalize("twin");
    }

    // 5. Turn complete: flush both buffers (whichever still hold text).
    if (content?.turnComplete) {
      this.finalize("you");
      this.finalize("twin");
    }

    // 6. Resumption handle — keep the latest resumable one for reconnects.
    const resume = message.sessionResumptionUpdate;
    if (resume?.resumable && resume.newHandle) {
      this.resumptionHandle = resume.newHandle;
    }

    // 7. GoAway: the server will disconnect soon — reconnect proactively while
    //    we still have a handle, so the conversation doesn't drop.
    if (
      message.goAway &&
      !this.stopped &&
      !this.reconnecting &&
      this.resumptionHandle &&
      this.reconnectAttempts < MAX_RECONNECTS
    ) {
      void this.reconnect();
    }

    // 8. Usage — cumulative; pass the latest snapshot through untouched.
    const usage = message.usageMetadata;
    if (usage) {
      this.opts.onUsage(usage as LiveUsage);
    }

    // 9. Tool calls: end_interview (the twin wraps up — its sign-off arrived in
    //    earlier messages, so the transcript already has it) and read_url (fetch
    //    a link the owner shared, then feed the result back so the twin can
    //    confirm what it found and ask informed follow-ups).
    const calls = message.toolCall?.functionCalls;
    if (calls) {
      for (const call of calls) {
        if (call?.name === END_INTERVIEW_TOOL_NAME) {
          this.opts.onEndRequested?.();
        } else if (call?.name === READ_URL_TOOL_NAME) {
          void this.handleReadUrl(call);
        }
      }
    }
  }

  /**
   * Fulfill a `read_url` tool call: fetch + save the page (server-side, SSRF-
   * guarded), then send the title + excerpt back as the function response so the
   * Live model can confirm what it read and continue. Surfaces a transient
   * "Reading …" activity to the UI while the fetch is in flight.
   */
  private async handleReadUrl(call: { id?: string; name?: string; args?: Record<string, unknown> }): Promise<void> {
    const url = typeof call.args?.url === "string" ? call.args.url.trim() : "";
    let host = "the link";
    try {
      host = new URL(url).hostname;
    } catch {
      /* leave the generic label */
    }
    this.opts.onActivity?.(`Reading ${host}…`);

    let response: Record<string, unknown>;
    try {
      const res = await fetch("/api/corpus/url", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = (await res.json().catch(() => null)) as
        | { name?: string; title?: string; excerpt?: string; message?: string; error?: string }
        | null;
      response = res.ok
        ? {
            ok: true,
            title: data?.title ?? host,
            summary: data?.excerpt ?? "",
            savedToCorpus: true,
            note: "The page was fetched and saved to the corpus. Briefly confirm what it is, then continue the interview.",
          }
        : { ok: false, error: data?.message ?? data?.error ?? "Couldn't read that URL." };
    } catch {
      response = { ok: false, error: "Couldn't reach that URL from the browser." };
    } finally {
      this.opts.onActivity?.(null);
    }

    try {
      this.session?.sendToolResponse({
        functionResponses: [{ id: call.id, name: call.name, response }],
      });
    } catch {
      /* session closed mid-fetch — nothing to send to */
    }
  }

  /**
   * Finalize the in-progress line for `role`, emitting an onTranscript entry and
   * clearing that buffer. No-op when the buffer is empty.
   */
  private finalize(role: TranscriptRole): void {
    const buffer = role === "you" ? this.userBuffer : this.twinBuffer;
    const text = buffer.trim();
    if (text.length === 0) {
      this.clearBuffer(role);
      return;
    }
    this.opts.onTranscript({ role, text, at: Date.now() });
    this.clearBuffer(role);
  }

  private clearBuffer(role: TranscriptRole): void {
    if (role === "you") this.userBuffer = "";
    else this.twinBuffer = "";
  }

  private resetBuffers(): void {
    this.userBuffer = "";
    this.twinBuffer = "";
  }

  /** Transition state and notify, deduping no-op transitions. */
  private setState(next: LiveSessionState): void {
    if (this.state === next) return;
    this.state = next;
    this.opts.onStateChange(next);
  }

  /** Record an error, surface a friendly message, and tear the session down. */
  private fail(err: unknown, friendly: string): void {
    this.setState("error");
    const detail = err instanceof Error ? err.message : String(err ?? "");
    this.opts.onError(detail ? `${friendly} (${detail})` : friendly);
    void this.teardownAfterError();
  }

  /** Release resources after a failure, preserving the "error" state. */
  private async teardownAfterError(): Promise<void> {
    this.stopped = true;
    this.sessionGen += 1;
    const session = this.session;
    this.session = null;
    try {
      session?.close();
    } catch {
      /* ignore */
    }
    const mic = this.mic;
    this.mic = null;
    try {
      await mic?.stop();
    } catch {
      /* ignore */
    }
    const player = this.player;
    this.player = null;
    try {
      await player?.close();
    } catch {
      /* ignore */
    }
    this.resetBuffers();
  }
}

/**
 * Factory mirroring the class constructor, for call sites that prefer a function.
 */
export function createLiveSession(opts: LiveSessionOptions): LiveInterviewSession {
  return new LiveInterviewSession(opts);
}
