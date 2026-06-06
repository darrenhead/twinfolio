"use client";

import * as React from "react";
import { Mic } from "lucide-react";
import { motion, useMotionValue, useSpring, useTransform } from "motion/react";

import type { LiveSessionState } from "@/lib/interview/live-session";
import { type RGB, rgbToHsl, hslToRgb } from "@/lib/interview/orb-color";

/** Who the orb is currently visualizing. */
type Speaker = "twin" | "you" | "idle";

/** Live mic + playback amplitudes, polled each frame (≈0..1 RMS). */
export type OrbLevels = { input: number; output: number };

/** RMS above this counts as "actively speaking" (hysteresis floor). */
const SPEAK_FLOOR = 0.045;
/** Maps raw speech RMS (~0.02–0.25) onto the orb's 0..1 reactive range. */
const LEVEL_GAIN = 4;

/**
 * Resolution of the low-res buffer the mesh gradient is painted into. The
 * browser upscales it (CSS) with bilinear smoothing, and that interpolation is
 * what melts the colour points into one organic flow — the trick behind
 * ElevenLabs' upscaled gradient image, with none of the hard concentric circles
 * a stack of CSS radial-gradients produces.
 */
const BUF = 22;

type Point = { color: RGB; x: number; y: number; sx: number; sy: number; ph: number };

/**
 * The voice orb at the center of the interview — a soft, living **mesh gradient
 * sphere** painted from the owner's THEME tokens (so it matches each deploy's
 * brand). Colour points drift continuously (faster + brighter while someone
 * speaks) and blend organically via an upscaled low-res canvas; soft halos swell
 * with the voice. While live the twin reads as the sphere reacting to its own
 * voice; when the mic is on you it cross-fades to your avatar (or a mic glyph).
 * Calm drift when idle, dimmed while connecting/muted, destructive on error,
 * static under prefers-reduced-motion. Decorative only.
 */
export function VoiceOrb({
  state,
  muted = false,
  levelsRef,
  avatarUrl,
}: {
  state: LiveSessionState;
  muted?: boolean;
  /** Ref to a sampler returning the current mic/playback amplitudes, polled each
   *  frame. A ref (not a bare function prop) keeps this client-only component off
   *  the Next "serializable props" heuristic and survives session restarts. */
  levelsRef?: React.RefObject<() => OrbLevels>;
  /** Your avatar (persona avatar). Shown while you speak; mic glyph if empty. */
  avatarUrl?: string;
}) {
  const live = state === "live";
  const errored = state === "error";
  const dimmed = state === "connecting" || state === "paused" || (muted && live);

  // Reactive amplitude in [0,1]. A motion value so the rAF loops drive the
  // animation without triggering React re-renders every frame.
  const level = useMotionValue(0);
  const coreScale = useSpring(useTransform(level, [0, 1], [1, 1.13]), {
    stiffness: 260,
    damping: 22,
    mass: 0.5,
  });
  // A single soft LIGHT bloom (not a tinted shadow) that swells gently with the
  // voice — keeps the "speaking" energy as a glow, never a dense dark cloud.
  const bloomScale = useSpring(useTransform(level, [0, 1], [1, 1.38]), {
    stiffness: 150,
    damping: 18,
  });
  const bloomOpacity = useTransform(level, [0, 1], [0.12, 0.32]);

  const [speaker, setSpeaker] = React.useState<Speaker>("idle");

  // ── Audio envelope → reactive `level` + who's speaking ───────────────────────
  React.useEffect(() => {
    if (!live || !levelsRef) {
      level.set(0);
      setSpeaker("idle");
      return;
    }

    let raf = 0;
    let inSm = 0;
    let outSm = 0;
    let current: Speaker = "idle";

    const tick = () => {
      const sample = levelsRef.current;
      const { input, output } = sample ? sample() : { input: 0, output: 0 };
      // Fast attack, slow release — reads as a voice envelope, not jitter.
      inSm += (input - inSm) * (input > inSm ? 0.5 : 0.12);
      outSm += (output - outSm) * (output > outSm ? 0.5 : 0.12);

      let next: Speaker;
      if (!muted && inSm > outSm && inSm > SPEAK_FLOOR) next = "you";
      else if (outSm > SPEAK_FLOOR) next = "twin";
      else if (!muted && inSm > SPEAK_FLOOR) next = "you";
      else next = "idle";

      if (next !== current) {
        current = next;
        setSpeaker(next);
      }

      if (next === "idle") {
        const t = performance.now() / 1000;
        level.set(0.12 + 0.06 * Math.sin(t * 1.3));
      } else {
        const active = next === "you" ? inSm : outSm;
        level.set(Math.min(1, active * LEVEL_GAIN));
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [live, levelsRef, muted, level]);

  // ── The mesh-gradient sphere, painted from theme tokens onto a tiny canvas ───
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  React.useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.width = BUF;
    canvas.height = BUF;

    // Resolve theme tokens → concrete RGB by painting them into a 1×1 buffer
    // (robust for oklch / any CSS colour format, since the canvas rasterizes it).
    const probe = document.createElement("canvas").getContext("2d");
    const cs = getComputedStyle(root);
    const toRGB = (token: string, fallback: RGB): RGB => {
      const v = cs.getPropertyValue(token).trim();
      if (!v || !probe) return fallback;
      try {
        probe.fillStyle = "#000";
        probe.fillStyle = v;
        probe.fillRect(0, 0, 1, 1);
        const d = probe.getImageData(0, 0, 1, 1).data;
        return [d[0], d[1], d[2]];
      } catch {
        return fallback;
      }
    };
    const primary = toRGB("--primary", [30, 41, 59]);
    const [baseH, baseS] = rgbToHsl(primary);
    // Luminous accents derived by rotating the brand hue (an analogous palette),
    // so a single-hue theme still reads alive + multi-tonal — never garish.
    const lum = (dh: number, s: number, l: number): RGB =>
      hslToRgb((((baseH + dh) % 360) + 360) % 360, s, l);

    // Five drifting colour points: a bright highlight, two hue-shifted shimmers,
    // a deep shadow, and the body. Their slow sine drift (phase/speed differ)
    // makes the gradient feel alive without ever repeating a seam.
    const points: Point[] = [
      { color: lum(0, Math.max(0.32, baseS), 0.66), x: 0.34, y: 0.3, sx: 0.5, sy: 0.42, ph: 0 },
      { color: lum(-42, 0.5, 0.56), x: 0.72, y: 0.44, sx: 0.4, sy: 0.55, ph: 2.1 },
      { color: lum(40, 0.46, 0.5), x: 0.44, y: 0.74, sx: 0.46, sy: 0.5, ph: 4.2 },
      { color: lum(0, Math.max(0.4, baseS), 0.15), x: 0.56, y: 0.86, sx: 0.5, sy: 0.46, ph: 3 },
      { color: primary, x: 0.5, y: 0.5, sx: 0.3, sy: 0.36, ph: 1.3 },
    ];

    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const img = ctx.createImageData(BUF, BUF);
    const data = img.data;
    let raf = 0;

    const paint = (t: number) => {
      const lv = level.get();
      const drift = reduce ? 0 : 0.05 + lv * 0.09;
      // Speaking lifts the whole sphere's brightness — the "energy" lives in the
      // orb (it lights up + swirls), not in a halo around it.
      const bri = 1 + lv * 0.3;
      const pts = points.map((p) => ({
        c: p.color,
        x: (p.x + Math.sin(t * p.sx + p.ph) * drift) * (BUF - 1),
        y: (p.y + Math.cos(t * p.sy + p.ph) * drift) * (BUF - 1),
      }));

      let o = 0;
      for (let j = 0; j < BUF; j++) {
        for (let i = 0; i < BUF; i++) {
          let wr = 0;
          let wg = 0;
          let wb = 0;
          let ws = 0;
          for (let k = 0; k < pts.length; k++) {
            const dx = i - pts[k].x;
            const dy = j - pts[k].y;
            // Inverse-distance weighting; eps softens the falloff into a blend.
            const w = 1 / (dx * dx + dy * dy + 8);
            wr += pts[k].c[0] * w;
            wg += pts[k].c[1] * w;
            wb += pts[k].c[2] * w;
            ws += w;
          }
          // Uint8ClampedArray clamps to 0..255, so the brightness lift is safe.
          data[o++] = (wr / ws) * bri;
          data[o++] = (wg / ws) * bri;
          data[o++] = (wb / ws) * bri;
          data[o++] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    };

    if (reduce) {
      paint(0);
      return;
    }
    const loop = () => {
      paint(performance.now() / 1000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [level]);

  const showYou = speaker === "you";

  return (
    <div ref={rootRef} className="relative flex size-48 items-center justify-center" aria-hidden>
      {/* One soft, LIGHT bloom — a gentle glow that feathers the rim and swells
          while someone speaks. Light (not a --primary tint) so it never reads as
          the dense dark cloud a navy halo makes on a pale background. */}
      {!errored ? (
        <motion.span
          className="absolute rounded-full blur-2xl"
          style={{
            width: 232,
            height: 232,
            background:
              "radial-gradient(closest-side, color-mix(in oklch, var(--primary), white 40%), transparent)",
            scale: bloomScale,
            opacity: bloomOpacity,
          }}
        />
      ) : null}

      <motion.div className="relative size-40" style={live ? { scale: coreScale } : undefined}>
        {/* Twin / idle: the mesh-gradient sphere. */}
        <motion.div
          className="absolute inset-0 overflow-hidden rounded-full"
          animate={{ opacity: showYou ? 0 : 1 }}
          transition={{ duration: 0.35, ease: "easeInOut" }}
          style={{
            boxShadow:
              "0 8px 28px -16px color-mix(in oklch, var(--primary), transparent 72%), inset 0 1px 0 0 rgba(255,255,255,0.22)",
          }}
        >
          {/* Low-res mesh, upscaled smoothly by the browser to fill the orb. */}
          <canvas ref={canvasRef} className="absolute inset-0 size-full" />
          {/* Soft, large top sheen for a glassy read — broad, never a hard spot. */}
          <div className="absolute inset-0 rounded-full bg-gradient-to-b from-white/12 to-transparent" />
          {/* State washes layered over the gradient. */}
          {errored ? (
            <div className="bg-destructive absolute inset-0 rounded-full opacity-80 mix-blend-color" />
          ) : null}
          {dimmed ? <div className="bg-background/45 absolute inset-0 rounded-full" /> : null}
        </motion.div>

        {/* You: avatar (or mic glyph) while the mic is on you. */}
        <motion.div
          className="ring-border/60 bg-muted text-muted-foreground absolute inset-0 flex items-center justify-center overflow-hidden rounded-full shadow-xl ring-1"
          animate={{ opacity: showYou ? 1 : 0 }}
          transition={{ duration: 0.35, ease: "easeInOut" }}
        >
          {avatarUrl ? (
            // Plain <img>: the persona avatar may be a data URL during onboarding
            // (next/image can't handle those), and it's already a trusted local value.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt="" className="size-full object-cover" />
          ) : (
            <Mic className="size-12" />
          )}
        </motion.div>
      </motion.div>
    </div>
  );
}
