"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import dynamic from "next/dynamic";
import { useLenis } from "lenis/react";

const HackerTerminal = dynamic(
  () => import("@/components/public/hacker-terminal").then((m) => m.HackerTerminal),
  { ssr: false }
);
const ZorkEngine = dynamic(
  () => import("@/components/public/zork-engine").then((m) => m.ZorkEngine),
  { ssr: false }
);
const IsoGame = dynamic(
  () => import("@/components/public/iso-game").then((m) => m.IsoGame),
  { ssr: false }
);

interface TerminalContextType {
  isTerminalOpen: boolean;
  toggleTerminal: () => void;
  closeTerminal: () => void;
  openZork: () => void;
  closeZork: () => void;
  openIso: () => void;
  closeIso: () => void;
}

const TerminalContext = createContext<TerminalContextType | undefined>(undefined);

export function TerminalProvider({ children }: { children: React.ReactNode }) {
  const [isTerminalOpen, setIsTerminalOpen] = useState(false);
  const [hasLoadedTerminal, setHasLoadedTerminal] = useState(false);
  const [isZorkOpen, setIsZorkOpen] = useState(false);
  const [isIsoOpen, setIsIsoOpen] = useState(false);
  const lenis = useLenis();

  useEffect(() => {
    if (isZorkOpen || isIsoOpen) {
      lenis?.stop();
      document.body.classList.add("force-system-cursor");
    } else {
      lenis?.start();
      document.body.classList.remove("force-system-cursor");
    }

    return () => {
      lenis?.start();
      document.body.classList.remove("force-system-cursor");
    };
  }, [isZorkOpen, isIsoOpen, lenis]);

  const toggleTerminal = useCallback(() => {
    setHasLoadedTerminal(true);
    setIsTerminalOpen((prev) => !prev);
  }, []);

  const closeTerminal = useCallback(() => setIsTerminalOpen(false), []);

  const openZork = useCallback(() => {
    setIsZorkOpen(true);
    setIsTerminalOpen(false);
  }, []);

  const closeZork = useCallback(() => setIsZorkOpen(false), []);

  const openIso = useCallback(() => {
    setIsIsoOpen(true);
    setIsTerminalOpen(false);
  }, []);

  const closeIso = useCallback(() => setIsIsoOpen(false), []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if ((e.key === "`" || e.key === "~") && !isEditable) {
        if (document.body.dataset.signal === "1") return;
        e.preventDefault();
        toggleTerminal();
      }

      if (e.key === "Escape" && isTerminalOpen) {
        setIsTerminalOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isTerminalOpen, toggleTerminal]);

  return (
    <TerminalContext.Provider
      value={{ isTerminalOpen, toggleTerminal, closeTerminal, openZork, closeZork, openIso, closeIso }}
    >
      {children}

      {hasLoadedTerminal && (
        <HackerTerminal
          isOpen={isTerminalOpen}
          onClose={closeTerminal}
          onLaunchZork={openZork}
          onLaunchIso={openIso}
        />
      )}

      {isZorkOpen && <ZorkEngine onClose={closeZork} />}
      {isIsoOpen && <IsoGame onClose={closeIso} />}
    </TerminalContext.Provider>
  );
}

export function useTerminal() {
  const context = useContext(TerminalContext);
  if (context === undefined) {
    throw new Error("useTerminal must be used within a TerminalProvider");
  }
  return context;
}
