"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useLenis } from "lenis/react";
import type { AcademicYear, Project } from "@/lib/types";
import { MaskedReveal } from "@/components/public/masked-reveal";
import { useSound } from "@/components/providers/sound-provider";

gsap.registerPlugin(ScrollTrigger);

const years: AcademicYear[] = ["First Year", "Second Year", "Third Year", "Fourth Year"];

export function ProjectsGlide({ projects }: { projects: Project[] }) {
  const rootRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const scrollTriggerRef = useRef<ScrollTrigger | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const lenis = useLenis();
  const { playHover, playClick } = useSound();

  const grouped = useMemo(() => {
    const all = years.map((year) => ({
      year,
      projects: projects.filter((project) => project.academic_year === year)
    }));
    const nonEmpty = all.filter((group) => group.projects.length > 0);
    return nonEmpty.length > 0 ? nonEmpty : all;
  }, [projects]);

  useEffect(() => {
    const root = rootRef.current;
    const track = trackRef.current;
    if (!root || !track || grouped.length <= 1) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) return;

    const context = gsap.context(() => {
      const mm = gsap.matchMedia();

      mm.add("(min-width: 768px)", () => {
        const setSkew = gsap.quickTo(".project-card", "skewX", {
          duration: 0.35,
          ease: "power3.out"
        });
        let skewResetTimer: ReturnType<typeof setTimeout> | null = null;

        const tween = gsap.to(track, {
          x: () => -(track.scrollWidth - window.innerWidth),
          ease: "none",
          scrollTrigger: {
            trigger: root,
            start: "top top",
            end: () => `+=${Math.max(1, track.scrollWidth - window.innerWidth)}`,
            scrub: 0.9,
            pin: true,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              if (progressBarRef.current) {
                progressBarRef.current.style.transform = `scaleX(${self.progress})`;
              }
              const idx = Math.round(self.progress * (grouped.length - 1));
              setActiveSlide((prev) => (prev === idx ? prev : idx));

              const clamped = gsap.utils.clamp(-2, 2, self.getVelocity() / -650);
              setSkew(clamped);
              if (skewResetTimer) clearTimeout(skewResetTimer);
              skewResetTimer = setTimeout(() => setSkew(0), 120);
            }
          }
        });
        scrollTriggerRef.current = tween.scrollTrigger ?? null;

        return () => {
          if (skewResetTimer) clearTimeout(skewResetTimer);
          setSkew(0);
        };
      });
    }, root);

    return () => {
      scrollTriggerRef.current = null;
      context.revert();
    };
  }, [grouped.length]);

  const jumpToSlide = (idx: number) => {
    playClick();
    setActiveSlide(idx);
    const st = scrollTriggerRef.current;
    if (!st || grouped.length <= 1) return;
    const targetY = st.start + (st.end - st.start) * (idx / (grouped.length - 1));
    if (lenis) {
      lenis.scrollTo(targetY, { duration: 1.0 });
    } else {
      window.scrollTo({ top: targetY, behavior: "smooth" });
    }
  };

  const isPinned = grouped.length > 1;

  return (
    <section
      ref={rootRef}
      id="projects"
      className={`relative w-full border-b border-line bg-paper overflow-x-clip ${
        isPinned ? "md:h-screen md:flex md:flex-col md:justify-between md:pt-24 md:pb-6" : "py-20 md:py-28"
      }`}
    >
      {/* Top Bar — normal flex flow so it never overlaps headings or entry counts */}
      {isPinned && (
        <div className="hidden md:flex shrink-0 items-center justify-between mx-auto w-full max-w-[1440px] px-10 lg:px-14 pb-4">
          <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-muted">
            02 / Selected Work
          </p>
          <div className="flex items-center gap-1 border border-line bg-surface/80 p-1">
            {grouped.map((g, idx) => (
              <button
                key={g.year}
                type="button"
                onClick={() => jumpToSlide(idx)}
                className={`px-3 py-1 font-mono text-[11px] uppercase tracking-[0.16em] transition-colors ${
                  activeSlide === idx ? "bg-ink text-paper" : "text-muted hover:text-ink"
                }`}
              >
                {String(idx + 1).padStart(2, "0")} · {g.year}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Horizontal Track Wrapper */}
      <div className={isPinned ? "md:flex-1 md:min-h-0 md:flex md:items-center md:overflow-hidden" : ""}>
        <div
          ref={trackRef}
          className={`flex flex-col md:flex-row w-full ${isPinned ? "md:w-max md:items-center" : ""}`}
        >
          {grouped.map(({ year, projects: yearProjects }, chapterIdx) => {
            const gridCols =
              yearProjects.length === 1
                ? "grid-cols-1 max-w-2xl"
                : yearProjects.length === 2
                ? "grid-cols-1 md:grid-cols-2"
                : "grid-cols-1 md:grid-cols-2 xl:grid-cols-3";

            return (
              <article
                key={year}
                className={`flex w-full md:w-screen shrink-0 flex-col justify-center px-5 ${
                  isPinned ? "py-16 md:py-0" : "py-8"
                } md:px-10 lg:px-14 border-b md:border-b-0 border-line last:border-b-0`}
              >
                <div className="mx-auto w-full max-w-[1440px]">
                  <div className="mb-5 md:mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-line pb-4">
                    <div>
                      <p className={`${isPinned ? "md:hidden" : ""} font-mono text-[11px] uppercase tracking-[0.24em] text-muted mb-2`}>
                        02 / Selected Work · {String(chapterIdx + 1).padStart(2, "0")}
                      </p>
                      <h2 className="font-display font-semibold text-4xl md:text-5xl leading-[0.98] tracking-[-0.035em] text-ink">
                        <MaskedReveal text={year} />
                      </h2>
                    </div>
                    <span className="font-mono text-xs uppercase tracking-[0.2em] text-muted tabular-nums">
                      {String(yearProjects.length).padStart(2, "0")}{" "}
                      {yearProjects.length === 1 ? "Entry" : "Entries"}
                    </span>
                  </div>

                  {yearProjects.length === 0 ? (
                    <div className="grid min-h-56 place-items-center border border-dashed border-line font-mono text-xs uppercase tracking-widest text-muted">
                      No entries published
                    </div>
                  ) : (
                    <div className={`grid ${gridCols} gap-6`}>
                      {yearProjects.map((project) => (
                        <Link
                          key={project.id}
                          href={`/project/${project.id}`}
                          onMouseEnter={playHover}
                          onClick={playClick}
                          data-cursor="VIEW"
                          className="project-card group flex flex-col h-full overflow-hidden border border-line bg-surface transition-colors duration-200 hover:border-accent"
                        >
                          <div className="relative w-full aspect-[16/10] md:aspect-[16/9] md:max-h-[38vh] overflow-hidden border-b border-line bg-paper shrink-0">
                            {project.image_url ? (
                              <Image
                                src={project.image_url}
                                alt={project.title}
                                fill
                                sizes="(max-width: 768px) 92vw, (max-width: 1280px) 46vw, 44vw"
                                className="object-cover object-left-top transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                              />
                            ) : (
                              <div className="h-full w-full bg-[linear-gradient(135deg,rgb(var(--accent)/0.25),rgb(var(--surface)))]" />
                            )}
                          </div>

                          <div className="flex flex-1 flex-col justify-between p-5 md:p-6">
                            <div>
                              <div className="flex items-start justify-between gap-4">
                                <h3 className="font-display text-xl md:text-2xl font-semibold leading-tight tracking-[-0.02em] text-ink transition-colors group-hover:text-accent">
                                  {project.title}
                                </h3>
                                <ArrowUpRight
                                  size={18}
                                  className="shrink-0 mt-1 text-muted transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent"
                                />
                              </div>
                              {project.description && (
                                <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted max-w-[56ch]">
                                  {project.description}
                                </p>
                              )}
                            </div>

                            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line/70 pt-3 font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
                              <span>{project.tech_stack.slice(0, 4).join(" · ")}</span>
                            </div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Bottom Progress Rail — normal flex flow so it never crosses cards */}
      {isPinned && (
        <div className="hidden md:flex shrink-0 items-center gap-6 mx-auto w-full max-w-[1440px] px-10 lg:px-14 pt-4 pointer-events-none">
          <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted tabular-nums">
            {String(activeSlide + 1).padStart(2, "0")} / {String(grouped.length).padStart(2, "0")}
          </span>
          <div className="h-[1.5px] flex-1 bg-line overflow-hidden">
            <div
              ref={progressBarRef}
              className="h-full w-full bg-accent origin-left"
              style={{ transform: "scaleX(0)" }}
            />
          </div>
          <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted">
            Scroll to glide
          </span>
        </div>
      )}
    </section>
  );
}
