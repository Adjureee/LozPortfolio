"use client";

import { ReactNode } from "react";
import { ReactLenis } from "lenis/react";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ReactLenis root options={{ lerp: 0.08, wheelMultiplier: 0.95, touchMultiplier: 1.15 }}>
      {children}
    </ReactLenis>
  );
}
