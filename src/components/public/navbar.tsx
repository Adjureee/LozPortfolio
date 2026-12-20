"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X, Volume2, VolumeX } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { useSound } from "@/components/providers/sound-provider";

const links = [
  { href: "#projects", label: "Work" },
  { href: "#experience", label: "Experience" },
  { href: "#craft", label: "Craft" },
  { href: "#contact", label: "Contact" }
];

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { isMuted, toggleMute, playClick } = useSound();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 40);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleNavClick = () => {
    playClick();
    setMobileMenuOpen(false);
  };

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-[100] transition-colors duration-200 ${
          scrolled
            ? "bg-paper/85 backdrop-blur-md border-b border-line py-4"
            : "bg-transparent border-b border-transparent py-6"
        }`}
      >
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-6 md:px-10">
          <a
            href="#home"
            onClick={playClick}
            className="font-display text-lg font-semibold tracking-tight text-ink whitespace-nowrap transition-colors hover:text-accent"
          >
            John Lozada
          </a>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-8">
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={playClick}
                className="text-sm font-medium text-muted whitespace-nowrap transition-colors hover:text-ink"
              >
                {link.label}
              </a>
            ))}
            <Link
              href="/os-showcase"
              onClick={playClick}
              className="text-sm font-medium text-muted whitespace-nowrap transition-colors hover:text-accent"
            >
              Retro OS
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                playClick();
                toggleMute();
              }}
              className="p-2 text-muted transition-colors hover:text-ink"
              aria-label={isMuted ? "Unmute sound" : "Mute sound"}
            >
              {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            <ThemeToggle />
            <button
              type="button"
              className="md:hidden p-2 -mr-2 text-ink transition-colors hover:text-accent"
              onClick={() => {
                playClick();
                setMobileMenuOpen(true);
              }}
              aria-label="Open Mobile Menu"
            >
              <Menu size={22} />
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-[110] bg-paper flex flex-col justify-between p-6"
          >
            <div className="flex items-center justify-between">
              <span className="font-display text-lg font-semibold tracking-tight text-ink">
                John Lozada
              </span>
              <button
                type="button"
                className="p-2 -mr-2 text-ink transition-colors hover:text-accent"
                onClick={handleNavClick}
                aria-label="Close Mobile Menu"
              >
                <X size={24} />
              </button>
            </div>

            <nav aria-label="Mobile" className="flex flex-col gap-4 border-t border-line pt-8">
              {links.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={handleNavClick}
                  className="font-display text-4xl font-medium tracking-tight text-ink border-b border-line pb-4 transition-colors hover:text-accent"
                >
                  {link.label}
                </a>
              ))}
              <Link
                href="/os-showcase"
                onClick={handleNavClick}
                className="font-display text-4xl font-medium tracking-tight text-muted pb-4 transition-colors hover:text-accent"
              >
                Retro OS
              </Link>
            </nav>

            <p className="text-sm text-muted">Philippines · johnlozada.is-a.dev</p>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
