"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { Experience } from "@/lib/types";
import { MaskedReveal } from "@/components/public/masked-reveal";

gsap.registerPlugin(ScrollTrigger);

export function ExperienceTimeline({ experiences }: { experiences: Experience[] }) {
  const rootRef = useRef<HTMLElement>(null);
  const railRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const context = gsap.context(() => {
      if (railRef.current) {
        gsap.fromTo(
          railRef.current,
          { scaleY: 0 },
          {
            scaleY: 1,
            ease: "none",
            scrollTrigger: {
              trigger: root,
              start: "top 65%",
              end: "bottom 75%",
              scrub: true
            }
          }
        );
      }

      gsap.utils.toArray<HTMLElement>(".timeline-line").forEach((line) => {
        gsap.to(line, {
          backgroundSize: "100% 100%",
          ease: "none",
          scrollTrigger: {
            trigger: line,
            start: "top 85%",
            end: "bottom 55%",
            scrub: true
          }
        });
      });
    }, root);

    return () => context.revert();
  }, [experiences]);

  return (
    <section
      ref={rootRef}
      id="experience"
      className="w-full border-b border-line bg-paper py-20 md:py-28"
    >
      <div className="mx-auto max-w-[1440px] px-5 md:px-10 lg:px-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
          <div className="lg:col-span-4">
            <div className="lg:sticky lg:top-28">
              <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-muted mb-3">
                04 / Experience
              </p>
              <h2 className="font-display text-5xl md:text-7xl leading-[0.96] tracking-tight text-ink">
                <MaskedReveal text="Work in" />{" "}
                <span className="italic text-accent">motion</span>
              </h2>
              <p className="mt-5 text-sm text-muted max-w-[34ch] leading-relaxed">
                Roles, collaborations, and shipping history across web applications and campus engineering teams.
              </p>
            </div>
          </div>

          <div className="lg:col-span-8 relative pl-7 md:pl-10">
            {/* Background hairline rail + scroll-drawn accent rail */}
            <div aria-hidden className="absolute left-0 top-0 bottom-0 w-px bg-line" />
            <div
              ref={railRef}
              aria-hidden
              className="absolute left-0 top-0 bottom-0 w-[1.5px] bg-accent origin-top"
              style={{ transform: "scaleY(0)" }}
            />

            {experiences.length === 0 ? (
              <p className="border border-dashed border-line p-8 font-mono text-xs uppercase tracking-widest text-muted">
                No entries published
              </p>
            ) : (
              experiences.map((experience) => (
                <article
                  key={experience.id}
                  className="relative pb-14 last:pb-2 border-b border-line/60 last:border-b-0 mb-14 last:mb-0"
                >
                  <span
                    aria-hidden
                    className="absolute -left-[32px] md:-left-[44px] top-2 size-2 rounded-full bg-accent"
                  />

                  <div className="flex flex-wrap items-center gap-3 mb-3">
                    <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted tabular-nums">
                      {experience.date_range}
                    </p>
                    {experience.is_current && (
                      <span className="inline-flex items-center gap-1.5 border border-accent/40 bg-accent/10 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-accent">
                        Current
                      </span>
                    )}
                  </div>

                  <h3 className="timeline-line line-mask font-display text-3xl md:text-5xl leading-tight">
                    {experience.title}
                  </h3>
                  <p className="mt-2 text-base text-muted">
                    {experience.company}
                    {experience.location && (
                      <span className="text-ink/80"> · {experience.location}</span>
                    )}
                  </p>

                  <ul className="mt-6 space-y-3 max-w-[65ch]">
                    {experience.bullet_points.map((point) => (
                      <li
                        key={point}
                        className="timeline-line line-mask text-base md:text-lg leading-relaxed"
                      >
                        {point.replace(/^\s*•\s*/, "")}
                      </li>
                    ))}
                  </ul>
                </article>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
