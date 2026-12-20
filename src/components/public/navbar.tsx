"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLenis } from "lenis/react";
import { Menu, X, Volume2, VolumeX } from "lucide-react";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { motion, AnimatePresence } from "framer-motion";
import { useSound } from "@/components/providers/sound-provider";

const links = [
  { href: "#home", label: "Home" },
  { href: "#projects", label: "Projects" },
  { href: "#achievements", label: "Achievements" },
  { href: "#experience", label: "Experience" },
  { href: "#contact", label: "Contact" }
];

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [progress, setProgress] = useState(0);
  const [activeSection, setActiveSection] = useState("#home");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const lenis = useLenis();
  const { isMuted, toggleMute, playHover, playClick } = useSound();

  useEffect(() => {
    const handleScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 50);
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? Math.min(Math.max(y / max, 0), 1) : 0);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("keydown", handleKeyDown);

    const sections = links
      .map((link) => document.querySelector(link.href))
      .filter(Boolean) as Element[];

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveSection(`#${visible[0].target.id}`);
        }
      },
      { rootMargin: "-35% 0px -45% 0px", threshold: [0.1, 0.35, 0.6] }
    );

    sections.forEach((sec) => observer.observe(sec));

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("keydown", handleKeyDown);
      observer.disconnect();
    };
  }, []);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    playClick();
    setMobileMenuOpen(false);
    if (lenis) {
      e.preventDefault();
      lenis.scrollTo(href);
    }
  };

  return (
    <>
      <nav
        className={`fixed inset-x-0 top-0 z-[100] transition-all duration-300 ${
          scrolled
            ? "bg-paper/85 backdrop-blur-md border-b border-line shadow-sm py-4"
            : "bg-transparent py-6"
        }`}
      >
        <div className="mx-auto flex w-full items-center justify-center px-5 relative md:px-12 min-h-[32px]">
          <div className="md:hidden absolute left-5 flex items-center">
            <button
              className="p-2 -ml-2 text-ink"
              onClick={() => {
                playClick();
                setMobileMenuOpen(true);
              }}
              onMouseEnter={playHover}
              aria-label="Open Mobile Menu"
            >
              <Menu size={24} />
            </button>
          </div>

          <div className="hidden md:flex flex-wrap items-center justify-center gap-10 lg:gap-12">
            {links.map((link) => {
              const isActive = activeSection === link.href;
              return (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={(e) => handleLinkClick(e, link.href)}
                  onMouseEnter={playHover}
                  className={`relative text-xs md:text-sm font-medium uppercase tracking-[0.18em] transition ${
                    isActive ? "text-accent" : "text-muted hover:text-accent"
                  }`}
                >
                  {link.label}
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-underline"
                      className="absolute -bottom-1.5 inset-x-0 h-px bg-accent"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    />
                  )}
                </a>
              );
            })}
            <Link
              href="/os-showcase"
              onClick={playClick}
              onMouseEnter={playHover}
              data-cursor="OPEN"
              className="text-xs md:text-sm font-medium uppercase tracking-[0.18em] text-muted transition hover:text-accent"
            >
              3D Desk
            </Link>
          </div>

          <div className="absolute right-5 md:right-12 flex items-center gap-4">
            <button
              onClick={() => {
                playClick();
                toggleMute();
              }}
              onMouseEnter={playHover}
              className="text-muted hover:text-accent transition-colors"
              aria-label={isMuted ? "Unmute sound" : "Mute sound"}
            >
              {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            <ThemeToggle />
          </div>
        </div>

        {/* Scroll progress hairline */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-accent origin-left transition-transform duration-100 ease-out"
          style={{ transform: `scaleX(${progress})` }}
        />
      </nav>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: "-100%" }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: "-100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed inset-0 z-[110] bg-paper flex flex-col items-center justify-center"
          >
            <button
              className="absolute top-6 right-5 p-2 text-ink"
              onClick={() => {
                playClick();
                setMobileMenuOpen(false);
              }}
              onMouseEnter={playHover}
              aria-label="Close Mobile Menu"
            >
              <X size={32} />
            </button>
            <div className="flex flex-col items-center gap-8">
              {links.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={(e) => handleLinkClick(e, link.href)}
                  onMouseEnter={playHover}
                  className={`font-display text-4xl uppercase tracking-[0.1em] transition-colors ${
                    activeSection === link.href ? "text-accent" : "text-ink hover:text-accent"
                  }`}
                >
                  {link.label}
                </a>
              ))}
              <Link
                href="/os-showcase"
                onClick={() => {
                  playClick();
                  setMobileMenuOpen(false);
                }}
                onMouseEnter={playHover}
                className="font-display text-4xl uppercase tracking-[0.1em] text-muted hover:text-accent transition-colors"
              >
                3D Desk
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
