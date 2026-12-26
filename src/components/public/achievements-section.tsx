"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { motion, AnimatePresence, useMotionValue, useSpring } from "framer-motion";
import type { Achievement } from "@/lib/types";
import { MaskedReveal } from "@/components/public/masked-reveal";

export function AchievementsSection({
  achievements
}: {
  achievements: Achievement[] | null;
}) {
  const [hoveredItem, setHoveredItem] = useState<Achievement | null>(null);
  const pointerX = useMotionValue(-300);
  const pointerY = useMotionValue(-300);
  const smoothX = useSpring(pointerX, { stiffness: 260, damping: 28, mass: 0.4 });
  const smoothY = useSpring(pointerY, { stiffness: 260, damping: 28, mass: 0.4 });

  if (!achievements || achievements.length === 0) return null;

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const previewW = 288;
    const previewH = 180;
    const margin = 16;
    const clampedX = Math.min(
      Math.max(e.clientX + 24, margin),
      Math.max(margin, window.innerWidth - previewW - margin)
    );
    const clampedY = Math.min(
      Math.max(e.clientY - 96, margin),
      Math.max(margin, window.innerHeight - previewH - margin)
    );
    pointerX.set(clampedX);
    pointerY.set(clampedY);
  };

  return (
    <section
      id="achievements"
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setHoveredItem(null)}
      className="relative w-full border-b border-line bg-paper py-20 md:py-28"
    >
      <div className="mx-auto max-w-[1440px] px-5 md:px-10 lg:px-14">
        <div className="mb-12 md:mb-16 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-muted mb-3">
              03 / Recognition
            </p>
            <h2 className="font-display text-5xl md:text-7xl tracking-tight text-ink">
              <MaskedReveal text="Featured" />{" "}
              <span className="italic text-accent">Index</span>
            </h2>
          </div>
          <span className="font-mono text-xs uppercase tracking-[0.2em] text-muted tabular-nums">
            {String(achievements.length).padStart(2, "0")} Highlights
          </span>
        </div>

        <div className="border-t border-line">
          {achievements.map((item, idx) => {
            const RowTag = item.url ? "a" : "div";
            const linkProps = item.url
              ? { href: item.url, target: "_blank", rel: "noreferrer" }
              : {};

            return (
              <RowTag
                key={item.id}
                {...linkProps}
                onMouseEnter={() => setHoveredItem(item)}
                data-cursor={item.url ? "OPEN" : undefined}
                className="group grid grid-cols-1 md:grid-cols-12 items-start md:items-center gap-4 md:gap-8 border-b border-line py-7 md:py-9 transition-colors duration-200 hover:bg-surface/55 px-2 -mx-2"
              >
                <span className="md:col-span-1 font-mono text-xs text-muted tabular-nums">
                  {String(idx + 1).padStart(2, "0")}
                </span>

                <span className="md:col-span-2 font-mono text-xs uppercase tracking-[0.16em] text-accent tabular-nums">
                  {item.date}
                </span>

                <div className="md:col-span-4">
                  <h3 className="font-display text-2xl md:text-3xl leading-tight text-ink transition-colors group-hover:text-accent">
                    {item.title}
                  </h3>
                </div>

                <p className="md:col-span-4 text-sm leading-relaxed text-muted">
                  {item.description}
                </p>

                <div className="hidden md:flex md:col-span-1 justify-end">
                  {item.url && (
                    <ArrowUpRight
                      size={18}
                      className="text-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent"
                    />
                  )}
                </div>

                {/* Mobile inline thumbnail */}
                {item.image_url && (
                  <div className="md:hidden relative aspect-[16/10] w-full overflow-hidden border border-line bg-surface mt-2">
                    <Image
                      src={item.image_url}
                      alt={item.title}
                      fill
                      sizes="92vw"
                      className="object-cover"
                    />
                  </div>
                )}
              </RowTag>
            );
          })}
        </div>
      </div>

      {/* Desktop cursor-tracking floating preview */}
      <AnimatePresence>
        {hoveredItem?.image_url && (
          <motion.div
            key={hoveredItem.id}
            aria-hidden
            initial={{ opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            style={{ x: smoothX, y: smoothY }}
            className="hidden lg:block pointer-events-none fixed top-0 left-0 z-[80] w-72 aspect-[16/10] overflow-hidden border border-line bg-surface shadow-2xl"
          >
            <Image
              src={hoveredItem.image_url}
              alt=""
              fill
              sizes="288px"
              className="object-cover"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
