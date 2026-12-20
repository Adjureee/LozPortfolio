"use client";

import { useRef } from "react";
import { motion, useInView } from "framer-motion";

export function MaskedReveal({
  text,
  delay = 0,
  start = true,
  className = "",
  highlightWord
}: {
  text: string;
  delay?: number;
  start?: boolean;
  className?: string;
  highlightWord?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-8% 0px" });
  const active = start && isInView;
  const lines = text.split("\n");
  let wordIndex = 0;

  return (
    <span ref={ref} className={`inline-block ${className}`}>
      {lines.map((line, lineIdx) => {
        const words = line.split(" ").filter(Boolean);
        return (
          <span key={lineIdx} className="block">
            {words.map((word, wIdx) => {
              const currentIdx = wordIndex++;
              const isHighlighted = highlightWord === word;
              return (
                <span
                  key={`${lineIdx}-${wIdx}`}
                  className="inline-block overflow-hidden align-bottom pb-[0.08em] -mb-[0.08em] mr-[0.26em] last:mr-0"
                >
                  <motion.span
                    className={`inline-block ${
                      isHighlighted ? "text-accent italic font-light" : ""
                    }`}
                    initial={{ y: "110%", opacity: 0 }}
                    animate={
                      active
                        ? { y: "0%", opacity: 1 }
                        : { y: "110%", opacity: 0 }
                    }
                    transition={{
                      duration: 0.72,
                      delay: delay + currentIdx * 0.045,
                      ease: [0.22, 1, 0.36, 1]
                    }}
                  >
                    {word}
                  </motion.span>
                </span>
              );
            })}
          </span>
        );
      })}
    </span>
  );
}
