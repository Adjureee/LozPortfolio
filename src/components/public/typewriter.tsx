"use client";

import { useEffect, useState, useRef } from "react";
import { useInView } from "framer-motion";

export function Typewriter({
  text,
  delay = 0,
  animateOnScroll = false,
  start = true
}: {
  text: string;
  delay?: number;
  animateOnScroll?: boolean;
  start?: boolean;
}) {
  const [displayText, setDisplayText] = useState(animateOnScroll ? "" : text);
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-10% 0px" });

  useEffect(() => {
    if (!start) return;
    if (animateOnScroll && !isInView) return;

    let i = 0;
    let interval: ReturnType<typeof setInterval> | null = null;
    const timer = setTimeout(() => {
      interval = setInterval(() => {
        i += 1;
        setDisplayText(text.slice(0, i));
        if (i >= text.length && interval) {
          clearInterval(interval);
          interval = null;
        }
      }, 32);
    }, delay);

    return () => {
      clearTimeout(timer);
      if (interval) clearInterval(interval);
    };
  }, [text, delay, animateOnScroll, isInView, start]);

  return <span ref={ref}>{displayText || text}</span>;
}
