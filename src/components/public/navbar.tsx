"use client";

import { useEffect, useRef, useState } from "react";
import { useLenis } from "lenis/react";
import { Menu, Search, X, Volume2, VolumeX } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { openCommandMenu } from "@/components/public/command-menu";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { useSound } from "@/components/providers/sound-provider";

const links = [
  { href: "#home", label: "Index" },
  { href: "#projects", label: "Work" },
  { href: "#achievements", label: "Recognition" },
  { href: "#experience", label: "Experience" },
  { href: "#contact", label: "Contact" }
];

function getWordmark(displayName?: string | null): string {
  const parts = displayName?.trim().split(/\s+/).filter(Boolean) ?? [];
  if (parts.length >= 2) {
    return `${parts[0]} ${parts[parts.length - 1]}`;
  }
  if (parts.length === 1) return parts[0];
  return "John Lozada";
}

export function Navbar({ displayName }: { displayName?: string | null }) {
  const [scrolled, setScrolled] = useState(false);
  const [activeHref, setActiveHref] = useState("#home");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const progressRef = useRef<HTMLDivElement>(null);
  const lenis = useLenis();
  const { isMuted, toggleMute, playHover, playClick } = useSound();

  const wordmark = getWordmark(displayName);

  useEffect(() => {
    const updateScroll = (y: number) => {
      setScrolled((prev) => {
        const next = y > 40;
        return prev === next ? prev : next;
      });
      if (progressRef.current) {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const p = max > 0 ? Math.min(Math.max(y / max, 0), 1) : 0;
        progressRef.current.style.transform = `scaleX(${p})`;
      }
    };

    const onWindowScroll = () => updateScroll(window.scrollY);
    window.addEventListener("scroll", onWindowScroll, { passive: true });
    updateScroll(window.scrollY);

    if (lenis) {
      const onLenis = () => updateScroll(lenis.scroll);
      lenis.on("scroll", onLenis);
      return () => {
        window.removeEventListener("scroll", onWindowScroll);
        lenis.off("scroll", onLenis);
      };
    }

    return () => window.removeEventListener("scroll", onWindowScroll);
  }, [lenis]);

  useEffect(() => {
    const sections = links
      .map((l) => document.querySelector(l.href))
      .filter(Boolean) as Element[];

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        const id = visible[0]?.target.id;
        if (!id) return;
        const matched = links.find((l) => l.href === `#${id}`);
        if (matched) setActiveHref(matched.href);
      },
      { rootMargin: "-30% 0px -50% 0px", threshold: [0.05, 0.25, 0.5] }
    );

    sections.forEach((sec) => observer.observe(sec));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = "hidden";
      lenis?.stop();
    } else {
      document.body.style.overflow = "";
      lenis?.start();
    }
    return () => {
      document.body.style.overflow = "";
      lenis?.start();
    };
  }, [mobileMenuOpen, lenis]);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    playClick();
    setMobileMenuOpen(false);
    if (lenis) {
      e.preventDefault();
      lenis.scrollTo(href, { duration: 1.4 });
    }
  };

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-[100] transition-colors duration-300 ${
          scrolled
            ? "bg-paper/80 backdrop-blur-xl border-b border-line"
            : "bg-transparent border-b border-transparent"
        }`}
      >
        <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between px-5 md:px-10 lg:px-14 h-16 md:h-20">
          {/* Left: Strong Wordmark */}
          <a
            href="#home"
            onClick={(e) => handleLinkClick(e, "#home")}
            className="font-display text-xl md:text-2xl font-bold leading-none tracking-[-0.035em] text-ink transition-opacity hover:opacity-80"
          >
            {wordmark}
          </a>

          {/* Center: Desktop Navigation with rolling-text micro-interaction */}
          <nav aria-label="Primary" className="hidden md:flex items-center gap-8 lg:gap-10">
            {links.map((link) => {
              const isActive = activeHref === link.href;
              return (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={(e) => handleLinkClick(e, link.href)}
                  onMouseEnter={playHover}
                  className={`group relative block h-[22px] leading-[22px] overflow-hidden text-[13px] font-medium transition-colors ${
                    isActive ? "text-accent" : "text-muted hover:text-ink"
                  }`}
                >
                  <span className="block h-[22px] leading-[22px] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-full">
                    {link.label}
                  </span>
                  <span
                    aria-hidden
                    className="absolute inset-x-0 top-0 block h-[22px] leading-[22px] translate-y-full text-ink transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-0"
                  >
                    {link.label}
                  </span>
                </a>
              );
            })}
          </nav>

          {/* Right: Controls */}
          <div className="flex items-center gap-3 md:gap-4">
            <button
              type="button"
              onClick={() => {
                playClick();
                openCommandMenu();
              }}
              onMouseEnter={playHover}
              aria-label="Open command menu"
              aria-keyshortcuts="Control+K Meta+K"
              className="hidden lg:inline-flex items-center gap-2 border border-line bg-paper/60 px-3 py-1.5 text-[13px] text-muted transition-colors hover:border-accent hover:text-ink"
            >
              <Search size={14} aria-hidden />
              <kbd className="font-sans">Ctrl K</kbd>
            </button>
            <button
              type="button"
              onClick={() => {
                playClick();
                toggleMute();
              }}
              onMouseEnter={playHover}
              className="p-2 text-muted hover:text-ink transition-colors"
              aria-label={isMuted ? "Unmute sound" : "Mute sound"}
            >
              {isMuted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </button>
            <ThemeToggle />
            <button
              type="button"
              className="md:hidden p-2 -mr-2 text-ink"
              onClick={() => {
                playClick();
                setMobileMenuOpen(true);
              }}
              aria-label="Open menu"
              aria-expanded={mobileMenuOpen}
            >
              <Menu size={22} />
            </button>
          </div>
        </div>

        {/* Zero-rerender scroll progress hairline */}
        <div
          ref={progressRef}
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] bg-accent origin-left will-change-transform"
          style={{ transform: "scaleX(0)" }}
        />
      </header>

      {/* Fullscreen Editorial Mobile Menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            initial={{ y: "-100%" }}
            animate={{ y: "0%" }}
            exit={{ y: "-100%" }}
            transition={{ duration: 0.55, ease: [0.76, 0, 0.24, 1] }}
            className="fixed inset-0 z-[120] flex flex-col justify-between bg-ink text-paper p-6"
          >
            <div className="flex items-center justify-between border-b border-paper/15 pb-5">
              <span className="font-display text-2xl font-bold tracking-[-0.035em]">
                {wordmark}
              </span>
              <button
                type="button"
                className="p-2 -mr-2 text-paper"
                onClick={() => {
                  playClick();
                  setMobileMenuOpen(false);
                }}
                aria-label="Close menu"
              >
                <X size={24} />
              </button>
            </div>

            <nav aria-label="Mobile" className="flex flex-col">
              {links.map((link, idx) => (
                <motion.a
                  key={link.href}
                  href={link.href}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 + idx * 0.05, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  onClick={(e) => handleLinkClick(e, link.href)}
                  className="flex items-baseline justify-between border-b border-paper/15 py-5"
                >
                  <span
                    className={`font-display text-4xl font-semibold tracking-[-0.03em] ${
                      activeHref === link.href ? "text-accent" : "text-paper"
                    }`}
                  >
                    {link.label}
                  </span>
                </motion.a>
              ))}
            </nav>

            <p className="text-sm opacity-60">
              Philippines · Available for collaborations
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
