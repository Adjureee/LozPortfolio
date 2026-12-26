"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useLenis } from "lenis/react";

export function Preloader({
  onComplete,
  displayName
}: {
  onComplete: () => void;
  displayName?: string | null;
}) {
  const [count, setCount] = useState(0);
  const lenis = useLenis();
  const year = new Date().getFullYear();
  const label = displayName?.trim() || "John Lyold Lozada";

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      onComplete();
      return;
    }

    document.body.style.overflow = "hidden";
    lenis?.stop();
    const duration = 850;
    const startTime = performance.now();
    let rafId = 0;
    let doneTimer: ReturnType<typeof setTimeout> | null = null;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setCount(Math.round(eased * 100));

      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        doneTimer = setTimeout(() => onComplete(), 160);
      }
    };

    rafId = requestAnimationFrame(tick);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onComplete();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      cancelAnimationFrame(rafId);
      if (doneTimer) clearTimeout(doneTimer);
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
      lenis?.start();
    };
  }, [onComplete, lenis]);

  return (
    <motion.div
      initial={{ y: "0%" }}
      exit={{ y: "-100%" }}
      transition={{ duration: 0.72, ease: [0.76, 0, 0.24, 1] }}
      onClick={onComplete}
      role="status"
      aria-label="Loading portfolio"
      className="fixed inset-0 z-[9999] flex flex-col justify-between bg-ink text-paper p-6 md:p-12 cursor-pointer select-none"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="overflow-hidden">
          <motion.p
            initial={{ y: "100%" }}
            animate={{ y: "0%" }}
            transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
            className="font-display text-xl md:text-2xl font-semibold tracking-[-0.03em]"
          >
            {label}
          </motion.p>
        </div>
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] opacity-60 tabular-nums">
          Portfolio — {year}
        </p>
      </div>

      <div className="flex flex-col gap-6">
        <div className="h-px w-full bg-paper/15 overflow-hidden">
          <div
            className="h-full bg-accent origin-left transition-transform duration-75 ease-out"
            style={{ transform: `scaleX(${count / 100})` }}
          />
        </div>
        <div className="flex items-end justify-between gap-4">
          <span className="font-mono text-[11px] uppercase tracking-[0.22em] opacity-55">
            Click or ESC to skip
          </span>
          <span className="font-display font-semibold text-6xl sm:text-7xl md:text-9xl leading-none tracking-[-0.04em] tabular-nums">
            {String(count).padStart(2, "0")}
          </span>
        </div>
      </div>
    </motion.div>
  );
}
