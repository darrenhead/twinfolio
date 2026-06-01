"use client";

import { motion } from "motion/react";

import { cn } from "@/lib/utils";
import type { LiveSessionState } from "@/lib/interview/live-session";

/**
 * The breathing voice orb at the center of the voice interview. It pulses with
 * concentric halos while the session is live and unmuted, dims while connecting,
 * and turns to the destructive hue on error. Purely decorative (aria-hidden).
 */
export function VoiceOrb({
  state,
  muted = false,
}: {
  state: LiveSessionState;
  muted?: boolean;
}) {
  const live = state === "live";
  const animating = live && !muted;

  return (
    <div className="relative flex size-64 items-center justify-center" aria-hidden>
      {animating ? (
        <>
          <motion.span
            className="bg-primary/20 absolute rounded-full"
            style={{ width: 200, height: 200 }}
            animate={{ scale: [1, 1.3, 1], opacity: [0.5, 0, 0.5] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.span
            className="bg-primary/10 absolute rounded-full"
            style={{ width: 250, height: 250 }}
            animate={{ scale: [1, 1.45, 1], opacity: [0.4, 0, 0.4] }}
            transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
          />
        </>
      ) : null}

      <motion.div
        className={cn(
          "from-primary to-primary/50 shadow-primary/30 relative size-36 rounded-full bg-gradient-to-br shadow-2xl",
          state === "error" && "from-destructive to-destructive/50 shadow-destructive/30",
          state === "connecting" && "opacity-70",
          muted && live && "from-muted-foreground/60 to-muted-foreground/30 shadow-none",
        )}
        animate={animating ? { scale: [1, 1.05, 1] } : { scale: 1 }}
        transition={{
          duration: 2.4,
          repeat: animating ? Infinity : 0,
          ease: "easeInOut",
        }}
      >
        {/* Specular highlight for a glassy, 3D feel. */}
        <div className="absolute inset-3 rounded-full bg-gradient-to-tl from-white/40 to-transparent" />
      </motion.div>
    </div>
  );
}
