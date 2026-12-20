"use client";

import { useEffect, useState, useRef } from "react";
import { motion, useInView } from "framer-motion";

export function Typewriter({ text, delay = 0, animateOnScroll = false, start = true }: { text: string; delay?: number; animateOnScroll?: boolean; start?: boolean }) {
  const [displayText, setDisplayText] = useState("");
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-10% 0px -10% 0px" });

  useEffect(() => {
    if (!start) return;
    if (animateOnScroll && !isInView) return;

    let i = 0;
    let interval: ReturnType<typeof setInterval> | null = null;
    const timer = setTimeout(() => {
      interval = setInterval(() => {
        setDisplayText(text.slice(0, i + 1));
        i++;
        if (i >= text.length && interval) {
          clearInterval(interval);
          interval = null;
        }
      }, 75);
    }, delay);

    return () => {
      clearTimeout(timer);
      if (interval) clearInterval(interval);
    };
  }, [text, delay, animateOnScroll, isInView, start]);

  return (
    <span ref={ref}>
      {displayText}
      <motion.span
        animate={{ opacity: [1, 0] }}
        transition={{ repeat: Infinity, duration: 0.8, ease: "linear" }}
        className="inline-block w-[0.1em] h-[1em] bg-accent ml-2 -mb-2"
      />
    </span>
  );
}
