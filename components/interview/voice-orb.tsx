"use client";

import * as React from "react";
import { Mic } from "lucide-react";
import { motion, useMotionValue, useSpring, useTransform } from "motion/react";

import { cn } from "@/lib/utils";
import type { LiveSessionState } from "@/lib/interview/live-session";

/** Who the orb is currently visualizing. */
type Speaker = "twin" | "you" | "idle";

/** Live mic + playback amplitudes, polled each frame (≈0..1 RMS). */
export type OrbLevels = { input: number; output: number };

/** RMS above this counts as "actively speaking" (hysteresis floor). */
const SPEAK_FLOOR = 0.045;
/** Maps raw speech RMS (~0.02–0.25) onto the orb's 0..1 reactive range. */
const LEVEL_GAIN = 4;

/**
 * The voice orb at the center of the interview. While live it pulses to the
 * cadence of whoever is speaking: the twin reads as the gradient sphere reacting
 * to its own voice, and when the mic is on you it flips to your avatar (or a mic
 * glyph if you haven't uploaded one), pulsing to your voice. Concentric halos
 * track the same amplitude. Falls back to a calm breath when nobody's talking,
 * dims while connecting/muted, and turns destructive on error. Decorative only.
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

  // Reactive amplitude in [0,1]. A motion value so the rAF loop drives the
  // animation without triggering React re-renders every frame.
  const level = useMotionValue(0);
  const coreScale = useSpring(useTransform(level, [0, 1], [1, 1.16]), {
    stiffness: 260,
    damping: 22,
    mass: 0.5,
  });
  const haloScale = useSpring(useTransform(level, [0, 1], [1, 1.4]), {
    stiffness: 170,
    damping: 18,
  });
  const haloOpacity = useTransform(level, [0, 1], [0.18, 0.55]);
  const haloScaleOuter = useSpring(useTransform(level, [0, 1], [1, 1.65]), {
    stiffness: 140,
    damping: 18,
  });
  const haloOpacityOuter = useTransform(level, [0, 1], [0.1, 0.38]);

  const [speaker, setSpeaker] = React.useState<Speaker>("idle");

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
      // Read the sampler fresh each frame so a session restart is picked up.
      const sample = levelsRef.current;
      const { input, output } = sample ? sample() : { input: 0, output: 0 };
      // Fast attack, slow release — reads as a voice envelope, not jitter.
      inSm += (input - inSm) * (input > inSm ? 0.5 : 0.12);
      outSm += (output - outSm) * (output > outSm ? 0.5 : 0.12);

      // Whoever is louder owns the orb; muted means only the twin can.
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
        // A gentle baseline breath so a quiet live call still feels alive.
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

  const showYou = speaker === "you";

  return (
    <div className="relative flex size-64 items-center justify-center" aria-hidden>
      {live ? (
        <>
          <motion.span
            className="bg-primary absolute rounded-full"
            style={{ width: 220, height: 220, scale: haloScale, opacity: haloOpacity }}
          />
          <motion.span
            className="bg-primary absolute rounded-full"
            style={{ width: 270, height: 270, scale: haloScaleOuter, opacity: haloOpacityOuter }}
          />
        </>
      ) : null}

      <motion.div className="relative size-36" style={live ? { scale: coreScale } : undefined}>
        {/* Twin / idle: the gradient sphere. */}
        <motion.div
          className={cn(
            "from-primary to-primary/50 shadow-primary/30 absolute inset-0 rounded-full bg-gradient-to-br shadow-2xl",
            state === "error" && "from-destructive to-destructive/50 shadow-destructive/30",
            state === "connecting" && "opacity-70",
            muted && live && "from-muted-foreground/60 to-muted-foreground/30 shadow-none",
          )}
          animate={{ opacity: showYou ? 0 : 1 }}
          transition={{ duration: 0.3, ease: "easeInOut" }}
        >
          {/* Specular highlight for a glassy, 3D feel. */}
          <div className="absolute inset-3 rounded-full bg-gradient-to-tl from-white/40 to-transparent" />
        </motion.div>

        {/* You: avatar (or mic glyph) while the mic is on you. */}
        <motion.div
          className="ring-border/60 bg-muted text-muted-foreground absolute inset-0 flex items-center justify-center overflow-hidden rounded-full ring-1"
          animate={{ opacity: showYou ? 1 : 0 }}
          transition={{ duration: 0.3, ease: "easeInOut" }}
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
