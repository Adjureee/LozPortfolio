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

              const clamped = gsap.utils.clamp(-2.5, 2.5, self.getVelocity() / -600);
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
      lenis.scrollTo(targetY, { duration: 1.1 });
    } else {
      window.scrollTo({ top: targetY, behavior: "smooth" });
    }
  };

  return (
    <section
      ref={rootRef}
      id="projects"
      className="relative w-full border-b border-line bg-paper overflow-x-clip"
    >
      {/* Desktop Chapter Jump Pills */}
      {grouped.length > 1 && (
        <div className="hidden md:flex items-center justify-between absolute top-24 inset-x-0 z-20 mx-auto max-w-[1440px] px-10 lg:px-14 pointer-events-none">
          <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-muted">
            02 / Selected Work
          </p>
          <div className="flex items-center gap-2 pointer-events-auto border border-line bg-paper/90 backdrop-blur-sm p-1">
            {grouped.map((g, idx) => (
              <button
                key={g.year}
                type="button"
                onClick={() => jumpToSlide(idx)}
                className={`px-3 py-1 font-mono text-[11px] uppercase tracking-[0.16em] transition-colors ${
                  activeSlide === idx
                    ? "bg-ink text-paper"
                    : "text-muted hover:text-ink"
                }`}
              >
                {String(idx + 1).padStart(2, "0")} · {g.year}
              </button>
            ))}
          </div>
        </div>
      )}

      <div
        ref={trackRef}
        className={`flex flex-col md:flex-row w-full ${
          grouped.length > 1 ? "md:h-screen md:w-max" : "md:min-h-[85vh]"
        }`}
      >
        {grouped.map(({ year, projects: yearProjects }, chapterIdx) => (
          <article
            key={year}
            className="flex w-full md:w-screen shrink-0 flex-col justify-center px-5 py-20 md:px-10 lg:px-14 md:pt-36 md:pb-20 border-b md:border-b-0 border-line"
          >
            <div className="mx-auto w-full max-w-[1440px]">
              <div className="mb-8 md:mb-10 flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-line pb-6">
                <div>
                  <p className="md:hidden font-mono text-[11px] uppercase tracking-[0.24em] text-muted mb-2">
                    02 / Selected Work · {String(chapterIdx + 1).padStart(2, "0")}
                  </p>
                  <h2 className="font-display text-5xl md:text-7xl lg:text-8xl leading-[0.94] tracking-tight text-ink">
                    <MaskedReveal text={year} />
                  </h2>
                </div>
                <span className="font-mono text-xs uppercase tracking-[0.2em] text-muted tabular-nums">
                  {String(yearProjects.length).padStart(2, "0")}{" "}
                  {yearProjects.length === 1 ? "Entry" : "Entries"}
                </span>
              </div>

              {yearProjects.length === 0 ? (
                <div className="grid min-h-64 place-items-center border border-dashed border-line font-mono text-xs uppercase tracking-widest text-muted">
                  No entries published
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                  {yearProjects.map((project, pIdx) => (
                    <Link
                      key={project.id}
                      href={`/project/${project.id}`}
                      onMouseEnter={playHover}
                      onClick={playClick}
                      data-cursor="VIEW"
                      className={`project-card group relative flex flex-col overflow-hidden border border-line bg-zinc-950 text-white ${
                        yearProjects.length === 2 && pIdx === 0
                          ? "md:col-span-1 xl:col-span-2"
                          : ""
                      }`}
                    >
                      <div className="relative aspect-[16/10] w-full overflow-hidden">
                        {project.image_url ? (
                          <Image
                            src={project.image_url}
                            alt={project.title}
                            fill
                            sizes="(max-width: 768px) 92vw, (max-width: 1280px) 48vw, 42vw"
                            className="object-cover object-left-top opacity-90 transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
                          />
                        ) : (
                          <div className="h-full w-full bg-[linear-gradient(135deg,rgb(var(--accent)/0.35),rgb(var(--accent-2)/0.25))]" />
                        )}

                        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/65 to-black/15" />

                        <div className="absolute inset-x-0 bottom-0 p-5 md:p-7">
                          <div className="mb-3 flex flex-wrap gap-1.5">
                            {project.tech_stack.slice(0, 4).map((tag) => (
                              <span
                                key={tag}
                                className="border border-white/25 bg-black/55 backdrop-blur-sm px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-white/95"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                          <div className="flex items-end justify-between gap-4">
                            <div>
                              <h3 className="font-display text-2xl md:text-4xl leading-tight text-white">
                                {project.title}
                              </h3>
                              {project.description && (
                                <p className="mt-2 line-clamp-2 text-sm text-white/80 max-w-[56ch]">
                                  {project.description}
                                </p>
                              )}
                            </div>
                            <ArrowUpRight
                              size={20}
                              className="shrink-0 text-accent transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1"
                            />
                          </div>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </article>
        ))}
      </div>

      {/* Horizontal glide progress rail */}
      {grouped.length > 1 && (
        <div className="hidden md:flex items-center gap-6 absolute bottom-7 inset-x-0 mx-auto max-w-[1440px] px-10 lg:px-14 z-20 pointer-events-none">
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
