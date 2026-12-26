"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ArrowDownRight } from "lucide-react";
import { useLenis } from "lenis/react";
import { motion, useMotionValue, useSpring, useTransform, AnimatePresence, type PanInfo } from "framer-motion";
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
  isReady = true
}: {
  config: SiteConfig | null;
  isReady?: boolean;
}) {
  const [showBurst, setShowBurst] = useState(false);
  const lenis = useLenis();
  const { playHover, playClick } = useSound();

  const hasConfig = Boolean(config?.display_name || config?.title || config?.about_me);
  const rawKicker = config?.hero_kicker?.trim() || "";
  const isShortKicker = rawKicker.length > 0 && rawKicker.length <= 32;
  const badgeRole = isShortKicker ? rawKicker : "Full-Stack Developer";
  const kickerLead = !isShortKicker && rawKicker.length > 0 ? rawKicker : null;

  const handleConnectClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    playClick();
    if (lenis) {
      lenis.scrollTo("#contact", { duration: 1.8 });
    } else {
      document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" });
    }
  };

  const handleYank = () => {
    playClick();
    if (!showBurst) setShowBurst(true);
  };

  return (
    <section
      id="home"
      className="relative min-h-[100svh] w-full overflow-x-clip border-b border-line pt-20 md:pt-24 flex flex-col justify-between"
    >
      <InkShaderCanvas />

      <div className="relative z-10 mx-auto w-full max-w-[1440px] flex-1 px-5 md:px-10 lg:px-14 flex flex-col justify-center py-10 md:py-16">
        {hasConfig ? (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-12 md:gap-8 lg:gap-10 items-center">
            {/* Left Column: Crisp Grotesque Display Hierarchy */}
            <div className="md:col-span-7 lg:col-span-8 flex flex-col items-start">
              {config?.display_name && (
                <motion.p
                  initial={{ opacity: 0, y: 12 }}
                  animate={isReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="font-mono text-xs uppercase tracking-[0.2em] text-muted mb-5"
                >
                  {config.display_name}
                </motion.p>
              )}

              <h1 className="font-display font-semibold text-[clamp(2.65rem,6.8vw,6.25rem)] leading-[0.95] tracking-[-0.04em] text-ink mb-6 md:mb-8">
                {config?.title ? (
                  <MaskedReveal text={config.title} delay={0.1} start={isReady} />
                ) : (
                  <MaskedReveal text="Building tactile, resilient web software." delay={0.1} start={isReady} />
                )}
              </h1>

              {(kickerLead || config?.about_me) && (
                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={isReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
                  transition={{ duration: 0.55, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="text-base md:text-lg text-muted leading-relaxed max-w-[54ch] mb-8 md:mb-10 space-y-3"
                >
                  {kickerLead && <p className="text-ink/85">{kickerLead}</p>}
                  {config?.about_me &&
                    config.about_me
                      .split("\n")
                      .filter((p) => p.trim() !== "")
                      .map((p, i) => <p key={i}>{p}</p>)}
                </motion.div>
              )}

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={isReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
                transition={{ duration: 0.5, delay: 0.34, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-wrap items-center gap-6"
              >
                <a
                  href="#contact"
                  onClick={handleConnectClick}
                  onMouseEnter={playHover}
                  data-cursor="OPEN"
                  className="group inline-flex items-center gap-3 rounded-full bg-ink px-7 py-3.5 text-sm font-medium text-paper transition-colors duration-200 hover:bg-accent hover:text-zinc-950"
                >
                  <span>Start a conversation</span>
                  <ArrowDownRight
                    size={16}
                    className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5"
                  />
                </a>
                <a
                  href="#projects"
                  onClick={(e) => {
                    e.preventDefault();
                    playClick();
                    if (lenis) lenis.scrollTo("#projects", { duration: 1.4 });
                    else document.getElementById("projects")?.scrollIntoView({ behavior: "smooth" });
                  }}
                  onMouseEnter={playHover}
                  className="text-sm font-medium text-muted underline underline-offset-4 decoration-line transition-colors hover:text-ink hover:decoration-accent"
                >
                  Selected work
                </a>
              </motion.div>
            </div>

            {/* Right Column: Elevated Tactile ID Badge */}
            <div className="md:col-span-5 lg:col-span-4 relative flex flex-col items-center justify-center pt-4 md:pt-0">
              {config?.avatar_url ? (
                <div
                  data-cursor="PULL"
                  className="relative flex flex-col items-center w-full max-w-[14.5rem] sm:max-w-[15.5rem] md:max-w-[16.5rem]"
                >
                  <MagneticAvatar
                    name={config.display_name || "John Lyold Lozada"}
                    role={badgeRole}
                    onYank={handleYank}
                    isTwinkling={showBurst}
                  >
                    {/* Base portrait NEVER fades to opacity 0 so image can never blink/vanish */}
                    <Image
                      src={config.avatar_url}
                      alt={config.display_name || "Profile portrait"}
                      fill
                      sizes="(max-width: 768px) 256px, 280px"
                      className="object-cover object-top"
                      priority
                    />
                    {config.hover_avatar_url && (
                      <Image
                        src={config.hover_avatar_url}
                        alt={`${config.display_name || "Profile"} alternate portrait`}
                        fill
                        sizes="(max-width: 768px) 256px, 280px"
                        loading="eager"
                        className={`object-cover object-top opacity-0 transition-opacity duration-500 ease-out group-hover:opacity-100 ${
                          showBurst ? "opacity-100" : ""
                        }`}
                      />
                    )}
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

                  <p className="mt-6 font-mono text-[10px] uppercase tracking-[0.24em] text-muted select-none">
                    Drag badge down ↓
                  </p>
                </div>
              ) : (
                <div className="border border-dashed border-line px-8 py-12 font-mono text-xs uppercase tracking-widest text-muted">
                  Portrait pending
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center py-24">
            <div className="border border-line bg-surface px-8 py-7 text-center">
              <p className="font-mono text-xs uppercase tracking-[0.24em] text-muted">
                No entries found
              </p>
              <h1 className="mt-3 font-display text-4xl font-semibold">Add hero content in the CMS.</h1>
            </div>
          </div>
        )}
      </div>

      {/* Bottom hairline index bar */}
      <div className="relative z-10 mx-auto w-full max-w-[1440px] border-t border-line/60 px-5 md:px-10 lg:px-14 py-4 flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
        <span>01 / Index</span>
        <span>Scroll to explore</span>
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
      `radial-gradient(circle at ${gx} ${gy}, rgba(255,255,255,0.24), transparent 58%)`
  );

  const barcodePattern = [2, 3, 1, 3, 2, 1, 4, 2, 1, 3, 2, 3, 1, 2, 4, 1, 2, 3, 1, 2];

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDragging || !cardRef.current) return;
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
      {/* Lanyard sling — desktop only so it never crosses mobile hero text */}
      <motion.div
        aria-hidden
        className="hidden md:block absolute bottom-[calc(100%-10px)] w-4 h-[140vh] bg-accent z-0 border-x border-black/20 shadow-[inset_0_0_8px_rgba(0,0,0,0.25)] pointer-events-none"
        style={{
          x,
          y,
          rotateZ: lanyardRotateZ,
          scaleY: lanyardScaleY,
          transformOrigin: "bottom center"
        }}
      />

      {/* Brushed metal clip & eyelet */}
      <motion.div
        aria-hidden
        className="hidden md:flex absolute -top-6 w-9 h-9 rounded-full border-[3px] border-line bg-gradient-to-b from-zinc-200 to-zinc-400 dark:from-zinc-600 dark:to-zinc-800 z-20 items-center justify-center shadow-[0_6px_14px_rgba(0,0,0,0.35)] pointer-events-none"
        style={{ x, y, rotateX, rotateY, rotateZ, transformOrigin: "top center" }}
      >
        <div className="w-2 h-4 rounded-sm bg-paper/90 border border-black/20 shadow-inner" />
      </motion.div>

      {/* Matte Studio ID Card */}
      <motion.div
        ref={cardRef}
        className="group relative flex flex-col w-full bg-surface rounded-2xl border border-line ring-1 ring-ink/10 dark:ring-white/10 border-t-[8px] border-t-accent shadow-[0_26px_60px_rgba(0,0,0,0.26)] cursor-grab z-10 pt-6 pb-5 px-4 select-none"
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
              className="pointer-events-none absolute -inset-2.5 rounded-[1.25rem] border border-accent/65 z-40"
            />
          )}
        </AnimatePresence>

        {/* Recessed slot punch */}
        <div className="absolute top-2 left-1/2 -translate-x-1/2 w-11 h-2 bg-paper border border-line rounded-full shadow-inner pointer-events-none" />

        {/* Subtle corner registration marks */}
        <span aria-hidden className="pointer-events-none absolute top-4 left-3 w-2 h-2 border-t border-l border-line" />
        <span aria-hidden className="pointer-events-none absolute top-4 right-3 w-2 h-2 border-t border-r border-line" />

        {/* Portrait frame */}
        <div className="relative w-full aspect-square rounded-xl overflow-hidden border border-line bg-ink pointer-events-none shadow-inner">
          {children}
        </div>

        {/* Badge footer metadata — strictly below photo on solid bg-surface */}
        <div className="mt-4 flex flex-col items-center text-center pointer-events-none">
          <div className="font-display text-lg font-semibold leading-tight tracking-[-0.025em] text-ink">
            {name}
          </div>
          <div className="mt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-accent">
            {role}
          </div>
          <div className="mt-3 flex w-full items-center justify-between border-t border-line/70 pt-2.5 px-1">
            <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted tabular-nums">
              No. 001
            </span>
            <div className="flex gap-[1.5px] h-3 items-center opacity-45">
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
