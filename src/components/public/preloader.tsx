"use client";

import { useEffect } from "react";
import { motion } from "framer-motion";
import { useLenis } from "lenis/react";

export function Preloader({
  onComplete,
  displayName
}: {
  onComplete: () => void;
  displayName?: string | null;
}) {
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

    const timer = setTimeout(() => {
      onComplete();
    }, 820);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onComplete();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
      lenis?.start();
    };
  }, [onComplete, lenis]);

  return (
    <motion.div
      role="status"
      aria-label="Loading portfolio"
      onClick={onComplete}
      className="fixed inset-0 z-[9999] cursor-pointer select-none overflow-hidden"
    >
      {/* Upper Shutter */}
      <motion.div
        initial={{ y: "0%" }}
        exit={{ y: "-100%" }}
        transition={{ duration: 0.72, ease: [0.76, 0, 0.24, 1] }}
        className="absolute inset-x-0 top-0 h-1/2 bg-paper flex items-end justify-center pb-5 px-6"
      >
        <div className="overflow-hidden">
          <motion.p
            initial={{ y: "110%", opacity: 0 }}
            animate={{ y: "0%", opacity: 1 }}
            transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
            className="font-display text-2xl md:text-3xl font-semibold tracking-[-0.03em] text-ink"
          >
            {label}
          </motion.p>
        </div>
      </motion.div>

      {/* Lower Shutter */}
      <motion.div
        initial={{ y: "0%" }}
        exit={{ y: "100%" }}
        transition={{ duration: 0.72, ease: [0.76, 0, 0.24, 1] }}
        className="absolute inset-x-0 bottom-0 h-1/2 bg-paper flex items-start justify-center pt-5 px-6"
      >
        <div className="overflow-hidden">
          <motion.p
            initial={{ y: "-110%", opacity: 0 }}
            animate={{ y: "0%", opacity: 1 }}
            transition={{ duration: 0.52, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="text-xs text-muted tabular-nums tracking-[0.06em]"
          >
            {year}
          </motion.p>
        </div>
      </motion.div>

      {/* Centered Vermilion Aperture Hairline */}
      <motion.div
        aria-hidden
        initial={{ scaleX: 0, opacity: 1 }}
        animate={{ scaleX: 1, opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-accent origin-center"
      />
    </motion.div>
  );
}
