"use client";

import { useEffect } from "react";
import { motion } from "framer-motion";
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

  return (
    <motion.div
      initial={{ opacity: 0, clipPath: "inset(4% 0% 0% 0%)" }}
      animate={{ opacity: 1, clipPath: "inset(0% 0% 0% 0%)" }}
      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
