"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

const MatrixOverlay = dynamic(
  () => import("@/components/public/matrix-overlay").then((m) => m.MatrixOverlay),
  { ssr: false }
);
const BsodOverlay = dynamic(
  () => import("@/components/public/bsod-overlay").then((m) => m.BsodOverlay),
  { ssr: false }
);
const AiTakeoverOverlay = dynamic(
  () => import("@/components/public/ai-takeover-overlay").then((m) => m.AiTakeoverOverlay),
  { ssr: false }
);

export function EasterEggHost() {
  const [mountMatrix, setMountMatrix] = useState(false);
  const [mountBsod, setMountBsod] = useState(false);
  const [mountAi, setMountAi] = useState(false);

  useEffect(() => {
    let keys = "";

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      keys = `${keys}${e.key.toLowerCase()}`.slice(-8);
      if (keys.includes("matrix")) {
        setMountMatrix(true);
        keys = "";
      } else if (keys.includes("crash")) {
        setMountBsod(true);
        keys = "";
      }
    };

    const onAiTakeover = () => setMountAi(true);

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("trigger-ai-takeover", onAiTakeover);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("trigger-ai-takeover", onAiTakeover);
    };
  }, []);

  return (
    <>
      {mountMatrix && <MatrixOverlay defaultActive />}
      {mountBsod && <BsodOverlay defaultActive />}
      {mountAi && <AiTakeoverOverlay defaultActive />}
    </>
  );
}
