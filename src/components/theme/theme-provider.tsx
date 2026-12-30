"use client";

import { useEffect, type ReactNode } from "react";

/** Dark, except for a visitor whose browser still holds the light theme they once chose. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    document.documentElement.classList.toggle("dark", window.localStorage.getItem("portfolio-theme") !== "light");
  }, []);

  return children;
}
