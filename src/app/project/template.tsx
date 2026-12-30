"use client";

import { useEffect } from "react";
import { useLenis } from "lenis/react";

export default function ProjectTemplate({ children }: { children: React.ReactNode }) {
  const lenis = useLenis();

  useEffect(() => {
    if (lenis) {
      lenis.scrollTo(0, { immediate: true });
    } else {
      window.scrollTo(0, 0);
    }
  }, [lenis]);

  return <div className="page-enter">{children}</div>;
}
