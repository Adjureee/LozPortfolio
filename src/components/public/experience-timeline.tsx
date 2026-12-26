"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { Experience } from "@/lib/types";
import { MaskedReveal } from "@/components/public/masked-reveal";

gsap.registerPlugin(ScrollTrigger);

function normalizeBullets(points: string[]): string[] {
  const merged: string[] = [];
  for (const raw of points) {
    const cleaned = raw.replace(/^\s*•\s*/, "").trim();
    if (!cleaned) continue;
    // Merge lowercase continuation fragments caused by comma-splitting in CMS
    if (merged.length > 0 && /^[a-z]/.test(cleaned)) {
      merged[merged.length - 1] = `${merged[merged.length - 1].replace(/[,\s]+$/, "")}, ${cleaned}`;
    } else {
      merged.push(cleaned);
    }
  }
  return merged;
}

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
              <h2 className="font-display font-semibold text-4xl md:text-6xl leading-[0.98] tracking-[-0.035em] text-ink">
                <MaskedReveal text="Experience" />
              </h2>
              <p className="mt-5 text-sm text-muted max-w-[34ch] leading-relaxed">
                Roles, collaborations, and shipping history across web applications and campus engineering teams.
              </p>
            </div>
          </div>

          <div className="lg:col-span-8 relative pl-7 md:pl-10">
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
              experiences.map((experience) => {
                const bullets = normalizeBullets(experience.bullet_points);
                return (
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

                    <h3 className="font-display font-semibold text-2xl md:text-4xl leading-tight tracking-[-0.025em] text-ink">
                      {experience.title}
                    </h3>
                    <p className="mt-2 text-base text-muted">
                      {experience.company}
                      {experience.location && (
                        <span className="text-ink/80"> · {experience.location}</span>
                      )}
                    </p>

                    <ul className="mt-6 space-y-3 max-w-[65ch]">
                      {bullets.map((point) => (
                        <li
                          key={point}
                          className="flex gap-3 text-base leading-relaxed text-ink/85"
                        >
                          <span aria-hidden className="text-accent select-none">
                            –
                          </span>
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </article>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
