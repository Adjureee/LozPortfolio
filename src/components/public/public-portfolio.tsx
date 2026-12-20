"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { PortfolioData } from "@/lib/types";
import { HeroSection } from "@/components/public/hero-section";
import { ProjectsGlide } from "@/components/public/projects-glide";
import { AchievementsSection } from "@/components/public/achievements-section";
import { ExperienceTimeline } from "@/components/public/experience-timeline";
import { ContactSection } from "@/components/public/contact-section";
import { Navbar } from "@/components/public/navbar";
import { CustomCursor } from "@/components/public/custom-cursor";
import { TechStackSection } from "@/components/public/tech-stack";

export function PublicPortfolio({ data }: { data: PortfolioData }) {
  const router = useRouter();

  useEffect(() => {
    let sequence = "";
    let clicks = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      sequence = `${sequence}${event.key.toLowerCase()}`.slice(-3);
      if (sequence === "loz") router.push("/admin-login");
    };

    const onClick = (event: MouseEvent) => {
      const inHotspot =
        event.clientX > window.innerWidth - 52 &&
        event.clientY > window.innerHeight - 52;
      if (!inHotspot) return;
      clicks += 1;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        clicks = 0;
      }, 1600);
      if (clicks >= 5) router.push("/admin-login");
    };

    window.addEventListener("keydown", onKey);
    window.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("click", onClick);
      if (timer) clearTimeout(timer);
    };
  }, [router]);

  return (
    <main className="relative min-h-screen bg-paper text-ink custom-cursor-active">
      <CustomCursor />
      <Navbar />
      <HeroSection config={data.config} contacts={data.contacts} />
      <ProjectsGlide projects={data.projects} />
      <ExperienceTimeline experiences={data.experiences} />
      <TechStackSection />
      <AchievementsSection achievements={data.achievements} />
      <ContactSection contacts={data.contacts} />
      <div aria-hidden className="fixed bottom-0 right-0 z-40 size-11 opacity-0" />
    </main>
  );
}
