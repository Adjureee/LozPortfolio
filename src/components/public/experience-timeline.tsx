"use client";

import type { Experience } from "@/lib/types";

export function ExperienceTimeline({ experiences }: { experiences: Experience[] }) {
  return (
    <section id="experience" className="w-full border-b border-line py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-6 md:px-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
          <div className="lg:col-span-4">
            <h2 className="lg:sticky lg:top-28 font-display text-4xl md:text-6xl font-medium tracking-[-0.03em] text-ink">
              Experience
            </h2>
          </div>

          <div className="lg:col-span-8 border-t border-line">
            {experiences.length === 0 ? (
              <p className="border-b border-line py-10 text-base text-muted">
                No experience entries published yet.
              </p>
            ) : (
              experiences.map((experience) => (
                <article
                  key={experience.id}
                  className="border-b border-line py-10 first:pt-8"
                >
                  <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2">
                    <h3 className="font-display text-2xl font-medium tracking-tight text-ink">
                      {experience.title}
                    </h3>
                    <div className="flex items-center gap-3 text-sm text-muted tabular-nums shrink-0">
                      {experience.is_current && (
                        <span className="font-medium text-accent">Current</span>
                      )}
                      <span>{experience.date_range}</span>
                    </div>
                  </div>

                  <p className="mt-1.5 text-base text-muted">
                    {experience.company}
                    {experience.location ? ` · ${experience.location}` : ""}
                  </p>

                  {experience.bullet_points.length > 0 && (
                    <ul className="mt-5 space-y-2.5 text-base leading-relaxed text-ink/90 max-w-[65ch]">
                      {experience.bullet_points.map((point) => (
                        <li key={point} className="flex gap-3">
                          <span aria-hidden className="text-accent select-none">
                            –
                          </span>
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
