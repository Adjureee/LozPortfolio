"use client";

import { useEffect, useState } from "react";
import { motion, useMotionValue, useSpring, AnimatePresence } from "framer-motion";

export function CustomCursor() {
  const [isEnabled, setIsEnabled] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [cursorLabel, setCursorLabel] = useState<string | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isClicking, setIsClicking] = useState(false);

  const cursorX = useMotionValue(-100);
  const cursorY = useMotionValue(-100);

  const outerX = useSpring(cursorX, { damping: 24, stiffness: 220, mass: 0.45 });
  const outerY = useSpring(cursorY, { damping: 24, stiffness: 220, mass: 0.45 });

  useEffect(() => {
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateEnabled = () => setIsEnabled(finePointer.matches && !reducedMotion.matches);
    updateEnabled();
    finePointer.addEventListener("change", updateEnabled);
    reducedMotion.addEventListener("change", updateEnabled);
    return () => {
      finePointer.removeEventListener("change", updateEnabled);
      reducedMotion.removeEventListener("change", updateEnabled);
    };
  }, []);

  useEffect(() => {
    if (!isEnabled) return;

    const moveCursor = (e: MouseEvent) => {
      cursorX.set(e.clientX);
      cursorY.set(e.clientY);

      if (document.body.classList.contains("force-system-cursor")) {
        setIsVisible(false);
        return;
      }

      setIsVisible(true);
    };

    const handleMouseOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const labeledEl = target.closest("[data-cursor]") as HTMLElement | null;
      if (labeledEl) {
        const label = labeledEl.getAttribute("data-cursor");
        setCursorLabel(label);
        setIsHovered(true);
        return;
      }

      setCursorLabel(null);
      const isInteractive = target.closest(
        "a, button, input, textarea, select, [role='button'], .project-card"
      );
      setIsHovered(Boolean(isInteractive));
    };

    const handleMouseLeave = () => setIsVisible(false);
    const handleMouseEnter = () => setIsVisible(true);
    const handleMouseDown = () => setIsClicking(true);
    const handleMouseUp = () => setIsClicking(false);

    window.addEventListener("mousemove", moveCursor, { passive: true });
    window.addEventListener("mouseover", handleMouseOver, { passive: true });
    window.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("mouseup", handleMouseUp);
    document.body.addEventListener("mouseleave", handleMouseLeave);
    document.body.addEventListener("mouseenter", handleMouseEnter);

    return () => {
      window.removeEventListener("mousemove", moveCursor);
      window.removeEventListener("mouseover", handleMouseOver);
      window.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("mouseup", handleMouseUp);
      document.body.removeEventListener("mouseleave", handleMouseLeave);
      document.body.removeEventListener("mouseenter", handleMouseEnter);
    };
  }, [isEnabled, cursorX, cursorY]);

  if (!isEnabled) return null;

  const size = cursorLabel ? 76 : isHovered ? 44 : isClicking ? 8 : 12;

  return (
    <>
      <motion.div
        className="pointer-events-none fixed top-0 left-0 z-[999999] rounded-full flex items-center justify-center overflow-hidden bg-white mix-blend-difference"
        style={{
          x: outerX,
          y: outerY,
          translateX: "-50%",
          translateY: "-50%",
          opacity: isVisible ? 1 : 0
        }}
        animate={{
          width: size,
          height: size,
          scale: isClicking ? 0.85 : 1
        }}
        transition={{ type: "spring", damping: 26, stiffness: 320, mass: 0.45 }}
      >
        <AnimatePresence mode="wait">
          {cursorLabel ? (
            <motion.span
              key={cursorLabel}
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.7 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
              className="text-[11px] font-bold uppercase tracking-[0.18em] text-black select-none"
            >
              {cursorLabel}
            </motion.span>
          ) : isHovered ? (
            <motion.span
              key="dot"
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0 }}
              transition={{ duration: 0.15 }}
              className="size-1.5 rounded-full bg-black"
            />
          ) : null}
        </AnimatePresence>
      </motion.div>

      <AnimatePresence>
        {isClicking && (
          <motion.div
            initial={{ scale: 0.5, opacity: 1, borderWidth: "3px" }}
            animate={{ scale: 2.5, opacity: 0, borderWidth: "0px" }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="pointer-events-none fixed top-0 left-0 z-[999998] rounded-full border-white mix-blend-difference"
            style={{
              x: outerX,
              y: outerY,
              width: 32,
              height: 32,
              translateX: "-50%",
              translateY: "-50%"
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
}
