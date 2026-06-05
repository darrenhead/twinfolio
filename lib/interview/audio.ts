// ─────────────────────────────────────────────────────────────────────────────
// audio.ts — browser audio utilities for the Gemini Live voice interview.
//
// Two halves of the duplex audio pipe, plus base64 helpers:
//   • MicCapture  — captures the mic, downsampled to 16 kHz mono PCM16, and
//                   streams each chunk to a callback as a base64 string. Uses an
//                   AudioWorklet (see public/interview-worklet.js) so conversion
//                   happens off the main thread.
//   • AudioPlayer — a gapless 24 kHz playback queue for the model's PCM16 audio
//                   chunks, with clear() for barge-in (interrupt) handling.
//
// All AudioContext usage is guarded for SSR — these classes only touch the Web
// Audio API in the browser. No React, no framework coupling.
//
// Audio format contract (from the Gemini Live docs / shared contract):
//   • Input  to the model: 16-bit PCM, 16000 Hz, mono, little-endian.
//   • Output from the model: 16-bit PCM, 24000 Hz, mono, little-endian.
// ─────────────────────────────────────────────────────────────────────────────

/** Sample rate (Hz) Gemini Live expects for microphone input. */
export const MIC_SAMPLE_RATE = 16000;

/** Sample rate (Hz) of the audio Gemini Live streams back to us. */
export const PLAYBACK_SAMPLE_RATE = 24000;

/** Max bytes per `String.fromCharCode` apply to avoid call-stack overflow. */
const BASE64_CHUNK = 0x8000; // 32 KiB

/** True only in a browser realm with Web Audio available. */
function hasAudioContext(): boolean {
  return (
    typeof window !== "undefined" &&
    (typeof window.AudioContext !== "undefined" ||
      typeof (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext !==
        "undefined")
  );
}

/**
 * Normalized RMS amplitude (≈0..1) from an analyser's time-domain data. Drives
 * the voice orb's audio-reactive pulse. `buf` is reused across calls (one
 * allocation per node) so this is cheap to poll every animation frame.
 */
export function rmsLevel(analyser: AnalyserNode, buf: Uint8Array<ArrayBuffer>): number {
  analyser.getByteTimeDomainData(buf);
  let sum = 0;
  for (let i = 0; i < buf.length; i++) {
    const v = (buf[i] - 128) / 128; // center the 0..255 byte range to [-1, 1]
    sum += v * v;
  }
  return Math.sqrt(sum / buf.length);
}

/** Resolve the AudioContext constructor, including the Safari-prefixed variant. */
function getAudioContextCtor(): typeof AudioContext {
  const w = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  const Ctor = w.AudioContext ?? w.webkitAudioContext;
  if (!Ctor) {
    throw new Error("Web Audio API is not available in this environment.");
  }
  return Ctor;
}

/**
 * Base64-encode an ArrayBuffer in a browser-safe, chunked manner. We avoid
 * `String.fromCharCode(...bigArray)` (which blows the call stack on large
 * buffers) by walking the bytes in 32 KiB windows.
 *
 * @param buffer - raw bytes to encode.
 * @returns standard (non-URL-safe) base64 string.
 */
export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += BASE64_CHUNK) {
    const slice = bytes.subarray(offset, offset + BASE64_CHUNK);
    // `apply` is bounded by the slice size, so the arg count stays safe.
    binary += String.fromCharCode.apply(null, slice as unknown as number[]);
  }
  return btoa(binary);
}

/**
 * Decode a base64 string to an ArrayBuffer (browser-safe). Inverse of
 * {@link arrayBufferToBase64}.
 *
 * @param base64 - standard base64 (no data: prefix).
 * @returns the decoded bytes' ArrayBuffer.
 */
export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Captures the microphone and streams it as base64-encoded 16 kHz mono PCM16.
 *
 * Lifecycle: `start(onChunk)` → (audio flows to `onChunk`) → `stop()`. Call
 * `setMuted(true)` to gate the stream without tearing down the graph.
 */
export class MicCapture {
  /** The mic capture sample rate (Hz). Always {@link MIC_SAMPLE_RATE}. */
  public readonly sampleRate = MIC_SAMPLE_RATE;

  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private worklet: AudioWorkletNode | null = null;
  // Side tap for amplitude visualization only (never reaches the model).
  private analyser: AnalyserNode | null = null;
  private levelBuf: Uint8Array<ArrayBuffer> | null = null;
  private muted = false;
  private started = false;

  /**
   * Begin capturing. Requests mic permission, builds a 16 kHz AudioContext,
   * loads the capture worklet, and forwards every PCM16 chunk (base64) to
   * `onChunk`. Idempotent guards prevent double-start.
   *
   * @param onChunk - called with base64-encoded little-endian PCM16 for each
   *   render quantum while unmuted.
   * @throws if Web Audio is unavailable (SSR) or mic permission is denied.
   */
  async start(onChunk: (base64Pcm16: string) => void): Promise<void> {
    if (this.started) return;
    if (!hasAudioContext()) {
      throw new Error("MicCapture.start called outside a browser with Web Audio.");
    }
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      throw new Error("getUserMedia is not available in this environment.");
    }

    this.started = true;

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });

      const Ctor = getAudioContextCtor();
      // Pin the context to 16 kHz so the worklet emits exactly what Live wants.
      // Most browsers honor this; older Safari may resample — see class docs.
      this.ctx = new Ctor({ sampleRate: MIC_SAMPLE_RATE });

      // Some browsers start the context suspended until a user gesture.
      if (this.ctx.state === "suspended") {
        await this.ctx.resume().catch(() => {
          /* best-effort; the caller's gesture should already have resumed it */
        });
      }

      await this.ctx.audioWorklet.addModule("/interview-worklet.js");

      this.source = this.ctx.createMediaStreamSource(this.stream);
      this.worklet = new AudioWorkletNode(this.ctx, "interview-capture", {
        numberOfInputs: 1,
        numberOfOutputs: 0,
        channelCount: 1,
        // "explicit" enforces the mono channelCount (default "max" ignores it),
        // so a stray stereo source is downmixed to mono rather than having all
        // but channel 0 silently dropped.
        channelCountMode: "explicit",
        channelInterpretation: "speakers",
      });

      this.worklet.port.onmessage = (event: MessageEvent<ArrayBuffer>) => {
        if (this.muted) return;
        const buffer = event.data;
        if (!buffer || buffer.byteLength === 0) return;
        onChunk(arrayBufferToBase64(buffer));
      };

      // worklet has no outputs, so connecting source -> worklet is enough; we do
      // NOT route to ctx.destination (that would echo the mic to the speakers).
      this.source.connect(this.worklet);

      // A parallel analyser tap so the UI can read the speaking amplitude. It has
      // no onward connection (analysers don't need to reach the destination), so
      // it never feeds back to the mic stream or the speakers.
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.analyser.smoothingTimeConstant = 0.6;
      this.levelBuf = new Uint8Array(this.analyser.fftSize);
      this.source.connect(this.analyser);
    } catch (err) {
      // Roll back any partial setup so a retry starts clean.
      this.started = false;
      await this.stop();
      throw err;
    }
  }

  /**
   * Mute/unmute the captured stream. Muting gates chunk delivery (the worklet
   * keeps running but its messages are dropped) so resuming is instant.
   *
   * @param value - true to mute, false to resume.
   */
  setMuted(value: boolean): void {
    this.muted = value;
    // Also gate at the track level so the browser's mic indicator reflects mute.
    const tracks = this.stream?.getAudioTracks() ?? [];
    for (const track of tracks) {
      track.enabled = !value;
    }
  }

  /** Whether the mic is currently muted. */
  isMuted(): boolean {
    return this.muted;
  }

  /**
   * Current microphone amplitude as a normalized RMS level (≈0..1). 0 while
   * muted or before capture starts. Cheap enough to poll every animation frame.
   */
  getLevel(): number {
    if (this.muted || !this.analyser || !this.levelBuf) return 0;
    return rmsLevel(this.analyser, this.levelBuf);
  }

  /**
   * Stop capturing and release all resources: disconnect nodes, stop tracks,
   * and close the AudioContext. Safe to call multiple times.
   */
  async stop(): Promise<void> {
    try {
      if (this.worklet) {
        this.worklet.port.onmessage = null;
        this.worklet.disconnect();
      }
    } catch {
      /* ignore */
    }
    try {
      this.analyser?.disconnect();
    } catch {
      /* ignore */
    }
    try {
      this.source?.disconnect();
    } catch {
      /* ignore */
    }
    for (const track of this.stream?.getTracks() ?? []) {
      try {
        track.stop();
      } catch {
        /* ignore */
      }
    }
    if (this.ctx && this.ctx.state !== "closed") {
      try {
        await this.ctx.close();
      } catch {
        /* ignore */
      }
    }

    this.worklet = null;
    this.source = null;
    this.analyser = null;
    this.levelBuf = null;
    this.stream = null;
    this.ctx = null;
    this.muted = false;
    this.started = false;
  }
}

/**
 * Gapless playback queue for the model's 24 kHz PCM16 audio chunks.
 *
 * Each `enqueue` decodes a chunk into an AudioBuffer and schedules it on the
 * AudioContext clock immediately after the previously-scheduled chunk, so the
 * stream plays without gaps even as chunks arrive piecemeal. `clear()` stops and
 * flushes everything scheduled — used for barge-in when the user interrupts.
 */
export class AudioPlayer {
  /** Playback sample rate (Hz). Always {@link PLAYBACK_SAMPLE_RATE}. */
  public readonly sampleRate = PLAYBACK_SAMPLE_RATE;

  private ctx: AudioContext | null = null;
  /** AudioContext-clock time (s) at which the next chunk should start. */
  private nextStartTime = 0;
  /** Currently-scheduled sources, tracked so clear() can stop them. */
  private readonly sources = new Set<AudioBufferSourceNode>();
  // Amplitude tap on the output bus, for the orb's audio-reactive pulse. Every
  // scheduled chunk routes through it on its way to the speakers.
  private analyser: AnalyserNode | null = null;
  private levelBuf: Uint8Array<ArrayBuffer> | null = null;

  /** Lazily create the playback AudioContext (browser only). */
  private ensureContext(): AudioContext {
    if (!hasAudioContext()) {
      throw new Error("AudioPlayer used outside a browser with Web Audio.");
    }
    if (!this.ctx || this.ctx.state === "closed") {
      const Ctor = getAudioContextCtor();
      this.ctx = new Ctor({ sampleRate: PLAYBACK_SAMPLE_RATE });
      this.nextStartTime = 0;
      // Output bus: chunks → analyser → destination. The analyser sees the full
      // mix so getLevel() reflects the twin's actual speaking amplitude.
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.analyser.smoothingTimeConstant = 0.6;
      this.levelBuf = new Uint8Array(this.analyser.fftSize);
      this.analyser.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  /**
   * Current playback amplitude as a normalized RMS level (≈0..1) — i.e. how
   * loudly the twin is speaking right now. 0 when nothing is playing.
   */
  getLevel(): number {
    if (!this.analyser || !this.levelBuf) return 0;
    return rmsLevel(this.analyser, this.levelBuf);
  }

  /**
   * Decode and schedule one PCM16 chunk for gapless playback.
   *
   * @param base64Pcm16 - base64 little-endian 16-bit PCM at 24 kHz mono.
   */
  enqueue(base64Pcm16: string): void {
    if (!base64Pcm16) return;

    const ctx = this.ensureContext();
    // Browsers may suspend the context until a gesture; resume best-effort.
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {
        /* ignore — a user gesture upstream should have resumed it */
      });
    }

    const arrayBuffer = base64ToArrayBuffer(base64Pcm16);
    // PCM16 → an even byte length; guard against a stray trailing byte.
    const sampleCount = Math.floor(arrayBuffer.byteLength / 2);
    if (sampleCount === 0) return;

    const view = new DataView(arrayBuffer);
    const float32 = new Float32Array(sampleCount);
    for (let i = 0; i < sampleCount; i++) {
      // little-endian signed 16-bit → normalized float in [-1, 1).
      float32[i] = view.getInt16(i * 2, true) / 0x8000;
    }

    const audioBuffer = ctx.createBuffer(1, sampleCount, PLAYBACK_SAMPLE_RATE);
    audioBuffer.copyToChannel(float32, 0);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    // Route through the analyser bus (falls back to destination defensively).
    source.connect(this.analyser ?? ctx.destination);

    const startAt = Math.max(ctx.currentTime, this.nextStartTime);
    source.start(startAt);
    this.nextStartTime = startAt + audioBuffer.duration;

    this.sources.add(source);
    source.onended = () => {
      this.sources.delete(source);
    };
  }

  /**
   * Stop and flush everything scheduled, and reset the playback clock. Used for
   * barge-in: when the model is interrupted we drop its queued audio instantly.
   */
  clear(): void {
    for (const source of this.sources) {
      try {
        source.onended = null;
        source.stop();
        source.disconnect();
      } catch {
        /* already stopped */
      }
    }
    this.sources.clear();
    // Next chunk should start at "now", not behind a stale schedule.
    this.nextStartTime = this.ctx ? this.ctx.currentTime : 0;
  }

  /** Flush queued audio without tearing down the context (alias of clear). */
  async stop(): Promise<void> {
    this.clear();
  }

  /** Flush and fully release the playback AudioContext. */
  async close(): Promise<void> {
    this.clear();
    try {
      this.analyser?.disconnect();
    } catch {
      /* ignore */
    }
    if (this.ctx && this.ctx.state !== "closed") {
      try {
        await this.ctx.close();
      } catch {
        /* ignore */
      }
    }
    this.ctx = null;
    this.analyser = null;
    this.levelBuf = null;
    this.nextStartTime = 0;
  }
}
