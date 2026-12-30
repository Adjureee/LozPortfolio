"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ArrowDownRight } from "lucide-react";
import { useLenis } from "lenis/react";
import { motion, useMotionValue, useSpring, useTransform, AnimatePresence, useReducedMotion, type PanInfo } from "framer-motion";
import type { SiteConfig } from "@/lib/types";
import { MaskedReveal } from "@/components/public/masked-reveal";
import { InkShaderCanvas } from "@/components/public/ink-shader-canvas";
import { useSound } from "@/components/providers/sound-provider";

const BURST_PARTICLES = Array.from({ length: 18 }, (_, i) => ({
  angle: (i / 18) * Math.PI * 2,
  dist: 140 + ((i * 53) % 140),
  size: i % 3 === 0 ? 10 : 6,
  isAccent: i % 2 === 0,
  rot: (i * 47) % 180
}));

function KineticBurst({ onComplete }: { onComplete: () => void }) {
  return (
    <motion.div
      aria-hidden
      initial={{ opacity: 1 }}
      animate={{ opacity: 0 }}
      transition={{ duration: 1.1, delay: 0.4 }}
      onAnimationComplete={onComplete}
      className="pointer-events-none fixed inset-0 z-[100] flex items-center justify-center overflow-hidden"
    >
      {BURST_PARTICLES.map((p, i) => (
        <motion.span
          key={i}
          className={p.isAccent ? "bg-accent" : "bg-ink"}
          style={{ position: "absolute", width: p.size, height: p.size }}
          initial={{ x: 0, y: 0, scale: 0, rotate: 0 }}
          animate={{
            x: Math.cos(p.angle) * p.dist,
            y: Math.sin(p.angle) * p.dist + 80,
            scale: [0, 1.2, 0],
            rotate: p.rot
          }}
          transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
        />
      ))}
    </motion.div>
  );
}

export function HeroSection({
  config,
  resumeUrl,
  isReady = true
}: {
  config: SiteConfig | null;
  resumeUrl?: string | null;
  isReady?: boolean;
}) {
  const [showBurst, setShowBurst] = useState(false);
  const lenis = useLenis();
  const { playHover, playClick } = useSound();

  const hasConfig = Boolean(config?.display_name || config?.title || config?.about_me);
  const rawKicker = config?.hero_kicker?.trim() || "";
  const isShortKicker = rawKicker.length > 0 && rawKicker.length <= 32;
  const badgeRole = isShortKicker ? rawKicker : "Full-stack developer";
  const kickerLead = !isShortKicker && rawKicker.length > 0 ? rawKicker : null;

  const handleAnchorClick = (e: React.MouseEvent<HTMLAnchorElement>, id: string, duration: number) => {
    playClick();
    // Without Lenis (reduced motion) the browser's own jump is the right behavior
    if (!lenis) return;
    e.preventDefault();
    lenis.scrollTo(`#${id}`, { duration });
  };

  const handleYank = () => {
    playClick();
    if (!showBurst) setShowBurst(true);
  };

  return (
    <section
      id="home"
      className="relative min-h-[100svh] w-full overflow-x-clip border-b border-line flex flex-col justify-center"
    >
      {/* Start the shader once the intro lifts; rendering behind it only delays load */}
      {isReady && <InkShaderCanvas />}

      <div className="relative z-10 mx-auto w-full max-w-[1440px] px-5 md:px-10 lg:px-14 flex flex-col justify-center">
        {hasConfig ? (
          <>
            {/* Upper Monumental Poster Zone */}
            <div className="pt-24 md:pt-28 pb-8 md:pb-12">
              <h1 className="font-display font-bold text-[clamp(2.65rem,8.4vw,8rem)] leading-[0.89] tracking-[-0.045em] text-ink">
                {config?.title ? (
                  <MaskedReveal text={config.title} delay={0.08} start={isReady} />
                ) : (
                  <MaskedReveal
                    text="Building tactile, resilient web software."
                    delay={0.08}
                    start={isReady}
                  />
                )}
              </h1>
            </div>

            {/* Lower Asymmetric Editorial Deck */}
            <div className="border-t border-line/70 pt-8 md:pt-10 pb-12 md:pb-14 grid grid-cols-1 md:grid-cols-12 gap-10 items-start">
              {/* Left Column: Attribution, Bio & Single Primary Action */}
              <div className="md:col-span-7 flex flex-col items-start justify-between gap-7">
                {(config?.display_name || (kickerLead && config?.about_me)) && (
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={isReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
                    transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {config?.display_name && (
                      <p className="text-base font-medium text-ink">{config.display_name}</p>
                    )}
                    {kickerLead && config?.about_me && (
                      <p className="text-sm text-muted mt-0.5">{config.about_me}</p>
                    )}
                  </motion.div>
                )}

                {(kickerLead || config?.about_me) && (
                  <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    animate={isReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
                    transition={{ duration: 0.55, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    className="text-base md:text-lg leading-relaxed text-ink/85 max-w-[48ch] space-y-3"
                  >
                    {kickerLead ? (
                      <p>{kickerLead}</p>
                    ) : (
                      config?.about_me &&
                      config.about_me
                        .split("\n")
                        .filter((p) => p.trim() !== "")
                        .map((p, i) => <p key={i}>{p}</p>)
                    )}
                  </motion.div>
                )}

                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={isReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
                  transition={{ duration: 0.5, delay: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-wrap items-center gap-x-6 gap-y-4"
                >
                  <a
                    href="#contact"
                    onClick={(e) => handleAnchorClick(e, "contact", 1.8)}
                    onMouseEnter={playHover}
                    data-cursor="OPEN"
                    className="group inline-flex items-center gap-3 rounded-full bg-ink px-6 py-4 text-sm sm:px-8 font-medium text-paper transition-colors duration-200 hover:bg-accent hover:text-white dark:hover:text-zinc-950"
                  >
                    <span>Start a conversation</span>
                    <ArrowDownRight
                      size={16}
                      className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5"
                    />
                  </a>
                  <a
                    href="#projects"
                    onClick={(e) => handleAnchorClick(e, "projects", 1.4)}
                    onMouseEnter={playHover}
                    className="py-2 text-sm font-medium text-muted underline underline-offset-4 decoration-line transition-colors hover:text-ink hover:decoration-accent"
                  >
                    Selected work
                  </a>
                  {resumeUrl && (
                    <a
                      href={resumeUrl}
                      target="_blank"
                      rel="noreferrer"
                      onMouseEnter={playHover}
                      className="py-2 text-sm font-medium text-muted underline underline-offset-4 decoration-line transition-colors hover:text-ink hover:decoration-accent"
                    >
                      Résumé
                    </a>
                  )}
                </motion.div>
              </div>

              {/* Right Column: Layered Tactile Studio Pass */}
              <div className="md:col-span-5 relative flex justify-center md:justify-end md:-mt-16 lg:-mt-20 z-20">
                {config?.avatar_url ? (
                  <div
                    data-cursor="PULL"
                    className="relative flex flex-col items-center w-full max-w-[15rem] sm:max-w-[15.75rem] md:max-w-[16.5rem]"
                  >
                    <MagneticAvatar
                      name={config.display_name || "John Lyold Lozada"}
                      role={badgeRole}
                      onYank={handleYank}
                      isTwinkling={showBurst}
                    >
                      {/* Base portrait stays permanently opacity-100 so image never vanishes */}
                      <Image
                        src={config.avatar_url}
                        alt={config.display_name || "Profile portrait"}
                        fill
                        sizes="230px"
                        className="object-cover object-top contrast-[1.04] saturate-[0.9] transition-[filter] duration-500 ease-out group-hover:saturate-100"
                        priority
                      />
                      {config.hover_avatar_url && (
                        <Image
                          src={config.hover_avatar_url}
                          alt={`${config.display_name || "Profile"} alternate portrait`}
                          fill
                          sizes="230px"
                          fetchPriority="low"
                          className={`object-cover object-top contrast-[1.04] opacity-0 transition-opacity duration-500 ease-out group-hover:opacity-100 ${
                            showBurst ? "opacity-100" : ""
                          }`}
                        />
                      )}
                      {/* Subtle editorial vignette to harmonize portrait with matte frame */}
                      <div
                        aria-hidden
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-black/10"
                      />
                    </MagneticAvatar>

                    {/* Secret AI Takeover trigger above the clip */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        window.dispatchEvent(new CustomEvent("trigger-ai-takeover"));
                      }}
                      className="absolute -top-4 left-1/2 -translate-x-1/2 w-8 h-10 bg-transparent z-[60]"
                      aria-label="Inspect badge clip"
                    />
                  </div>
                ) : (
                  <div className="border border-dashed border-line px-8 py-12 text-sm text-muted">
                    Portrait pending
                  </div>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="flex items-center justify-center py-28">
            <div className="border border-line bg-surface px-8 py-7 text-center">
              <p className="text-sm text-muted">No entries found</p>
              <h1 className="mt-3 font-display text-4xl font-semibold">
                Add hero content in the CMS.
              </h1>
            </div>
          </div>
        )}
      </div>

      {showBurst && <KineticBurst onComplete={() => setShowBurst(false)} />}
    </section>
  );
}

function MagneticAvatar({
  children,
  name,
  role,
  onYank,
  isTwinkling
}: {
  children: React.ReactNode;
  name: string;
  role: string;
  onYank?: () => void;
  isTwinkling?: boolean;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const hoverX = useMotionValue(0);
  const hoverY = useMotionValue(0);

  const smoothX = useSpring(x, { stiffness: 260, damping: 22, mass: 0.6 });
  const smoothY = useSpring(y, { stiffness: 260, damping: 22, mass: 0.6 });
  const smoothHoverX = useSpring(hoverX, { stiffness: 220, damping: 20, mass: 0.4 });
  const smoothHoverY = useSpring(hoverY, { stiffness: 220, damping: 20, mass: 0.4 });

  const reducedMotion = useReducedMotion();
  const hasYankedRef = useRef(false);
  const [isDragging, setIsDragging] = useState(false);

  const combinedX = useTransform([smoothX, smoothHoverX], ([dx, hx]: number[]) => dx + hx);
  const combinedY = useTransform([smoothY, smoothHoverY], ([dy, hy]: number[]) => dy + hy);

  const rotateX = useTransform(combinedY, [-180, 180], [20, -20]);
  const rotateY = useTransform(combinedX, [-180, 180], [-20, 20]);
  const rotateZ = useTransform(smoothX, [-180, 180], [-7, 7]);
  const lanyardRotateZ = useTransform(smoothX, [-180, 180], [18, -18]);
  const lanyardScaleY = useTransform(y, [0, 220], [1, 1.12]);
  const glareX = useTransform(combinedX, [-140, 140], ["12%", "88%"]);
  const glareY = useTransform(combinedY, [-140, 140], ["12%", "88%"]);
  const glareBg = useTransform(
    [glareX, glareY],
    ([gx, gy]) =>
      `radial-gradient(circle at ${gx} ${gy}, rgba(255,255,255,0.22), transparent 56%)`
  );

  const barcodePattern = [2, 3, 1, 3, 2, 1, 4, 2, 1, 3, 2, 3, 1, 2, 4, 1, 2, 3, 1, 2];

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || isDragging || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    hoverX.set(((e.clientX - cx) / rect.width) * 140);
    hoverY.set(((e.clientY - cy) / rect.height) * 140);
  };

  const handlePointerLeave = () => {
    hoverX.set(0);
    hoverY.set(0);
  };

  const handleDrag = (_event: unknown, info: PanInfo) => {
    if (info.offset.y > 140 && !hasYankedRef.current) {
      hasYankedRef.current = true;
      onYank?.();
    } else if (info.offset.y < 80) {
      hasYankedRef.current = false;
    }
  };

  return (
    <div
      className="relative flex flex-col items-center justify-center w-full mx-auto z-30"
      style={{ perspective: 1200 }}
    >
      {/* Woven Carbon Lanyard — desktop only so it stays clean behind the fixed navbar */}
      <motion.div
        aria-hidden
        className="hidden md:flex justify-center absolute bottom-[calc(100%-8px)] w-3 h-[140vh] bg-zinc-900 border-x border-white/10 z-0 pointer-events-none shadow-[inset_0_0_6px_rgba(0,0,0,0.45)]"
        style={{
          x,
          y,
          rotateZ: lanyardRotateZ,
          scaleY: lanyardScaleY,
          transformOrigin: "bottom center",
          backgroundImage:
            "repeating-linear-gradient(45deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 2px, transparent 2px, transparent 5px)"
        }}
      >
        <span className="h-full w-px bg-accent/80" />
      </motion.div>

      {/* Machined Dark-Titanium Clasp */}
      <motion.div
        aria-hidden
        className="hidden md:flex absolute -top-4 w-7 h-7 rounded-md border border-white/15 bg-gradient-to-b from-zinc-600 to-zinc-800 z-20 items-center justify-center shadow-[0_8px_18px_rgba(0,0,0,0.4)] pointer-events-none"
        style={{ x, y, rotateX, rotateY, rotateZ, transformOrigin: "top center" }}
      >
        <div className="w-1.5 h-3.5 rounded-sm bg-zinc-950/90 border border-white/10" />
      </motion.div>

      {/* Matte Obsidian / Alabaster Studio Pass */}
      <motion.div
        ref={cardRef}
        className="group relative flex flex-col w-full bg-surface/95 backdrop-blur-md rounded-2xl border border-line ring-1 ring-ink/10 dark:ring-white/10 shadow-[0_32px_80px_rgba(0,0,0,0.45)] cursor-grab z-10 pt-6 pb-5 px-4 select-none"
        style={{
          x,
          y,
          rotateX,
          rotateY,
          rotateZ,
          transformOrigin: "top center",
          transformStyle: "preserve-3d"
        }}
        drag
        dragConstraints={{ top: 0, left: 0, right: 0, bottom: 0 }}
        dragElastic={0.42}
        dragTransition={{ bounceStiffness: 340, bounceDamping: 16 }}
        whileDrag={{ scale: 1.03, cursor: "grabbing" }}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onDrag={handleDrag}
        onDragStart={() => {
          setIsDragging(true);
          hoverX.set(0);
          hoverY.set(0);
        }}
        onDragEnd={(_e, info) => {
          setIsDragging(false);
          if (info.offset.y > 140) onYank?.();
        }}
        whileHover={{ scale: 1.02 }}
      >
        {/* Specular tilt glare */}
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-2xl z-30 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          style={{ background: glareBg }}
        />

        {/* Accent pull frame */}
        <AnimatePresence>
          {(isDragging || isTwinkling) && (
            <motion.div
              aria-hidden
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="pointer-events-none absolute -inset-2 rounded-[1.2rem] border border-accent/65 z-40"
            />
          )}
        </AnimatePresence>

        {/* Recessed slot punch + micro vermilion accent */}
        <div className="absolute top-2 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 pointer-events-none">
          <div className="w-10 h-1.5 bg-paper border border-line rounded-full shadow-inner" />
          <div className="w-10 h-[2px] bg-accent rounded-full" />
        </div>

        {/* Portrait frame */}
        <div className="relative w-full aspect-square rounded-xl overflow-hidden border border-line bg-zinc-950 pointer-events-none shadow-inner">
          {children}
        </div>

        {/* Card metadata — clean typographic hierarchy */}
        <div className="mt-4 flex flex-col items-start pointer-events-none px-0.5">
          <div className="font-display text-lg font-semibold leading-tight tracking-[-0.025em] text-ink">
            {name}
          </div>
          <div className="mt-0.5 text-[13px] text-muted">{role}</div>
          <div className="mt-3.5 flex w-full items-center justify-between border-t border-line/70 pt-3">
            <span className="inline-flex items-center gap-2 text-[13px] text-muted tabular-nums">
              <span aria-hidden className="size-1.5 rounded-full bg-accent" />
              Pass 001
            </span>
            <div className="flex gap-[1.5px] h-3 items-center opacity-40">
              {barcodePattern.map((w, i) => (
                <span key={i} className="bg-ink h-full block" style={{ width: `${w}px` }} />
              ))}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
