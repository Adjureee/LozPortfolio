"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import type { AcademicYear, Project } from "@/lib/types";
import { useSound } from "@/components/providers/sound-provider";

const yearOrder: AcademicYear[] = ["Fourth Year", "Third Year", "Second Year", "First Year"];

export function ProjectsGlide({ projects }: { projects: Project[] }) {
  const { playClick } = useSound();
  const [selectedYear, setSelectedYear] = useState<"All" | AcademicYear>("All");

  const availableYears = useMemo(
    () => yearOrder.filter((year) => projects.some((p) => p.academic_year === year)),
    [projects]
  );

  const filtered = useMemo(
    () =>
      selectedYear === "All"
        ? projects
        : projects.filter((project) => project.academic_year === selectedYear),
    [projects, selectedYear]
  );

  const featured = filtered.slice(0, 2);
  const archive = filtered.slice(2);

  return (
    <section id="projects" className="w-full border-b border-line py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-6 md:px-10">
        <div className="mb-12 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <h2 className="font-display text-4xl md:text-6xl font-medium tracking-[-0.03em] text-ink">
            Selected Work
          </h2>

          {availableYears.length > 1 && (
            <div
              role="tablist"
              aria-label="Filter projects by year"
              className="inline-flex w-fit flex-wrap items-center border border-line bg-surface p-1"
            >
              {(["All", ...availableYears] as const).map((tab) => {
                const active = selectedYear === tab;
                return (
                  <button
                    key={tab}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => {
                      playClick();
                      setSelectedYear(tab);
                    }}
                    className={`px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors duration-200 ${
                      active
                        ? "bg-ink text-paper"
                        : "text-muted hover:text-ink"
                    }`}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {filtered.length === 0 ? (
          <div className="border border-line bg-surface px-6 py-16 text-center text-base text-muted">
            No projects published yet.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {featured.map((project, idx) => (
                <Link
                  key={project.id}
                  href={`/project/${project.id}`}
                  onClick={playClick}
                  className={`group flex flex-col border border-line bg-surface transition-colors duration-200 hover:border-accent ${
                    featured.length === 1
                      ? "lg:col-span-12"
                      : idx === 0
                      ? "lg:col-span-7"
                      : "lg:col-span-5"
                  }`}
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-line bg-paper">
                    {project.image_url ? (
                      <Image
                        src={project.image_url}
                        alt={project.title}
                        fill
                        sizes={
                          idx === 0
                            ? "(max-width: 1024px) 100vw, 58vw"
                            : "(max-width: 1024px) 100vw, 42vw"
                        }
                        className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="h-full w-full bg-[linear-gradient(135deg,rgb(var(--accent)/0.14),rgb(var(--surface)))]" />
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-6 md:p-8">
                    <div>
                      <div className="flex items-start justify-between gap-4">
                        <h3 className="font-display text-2xl font-medium tracking-tight text-ink transition-colors group-hover:text-accent">
                          {project.title}
                        </h3>
                        <ArrowUpRight
                          size={20}
                          className="shrink-0 text-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent"
                        />
                      </div>
                      {project.description && (
                        <p className="mt-3 line-clamp-2 text-base leading-relaxed text-muted max-w-[60ch]">
                          {project.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4 text-sm text-muted tabular-nums">
                      <span>{project.tech_stack.slice(0, 4).join(" · ")}</span>
                      <span>{project.academic_year}</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            {archive.length > 0 && (
              <div className="mt-12 border-t border-line">
                {archive.map((project) => (
                  <Link
                    key={project.id}
                    href={`/project/${project.id}`}
                    onClick={playClick}
                    className="group grid grid-cols-1 md:grid-cols-12 items-center gap-3 md:gap-6 border-b border-line py-6 transition-colors duration-200 hover:bg-surface/60 px-2 -mx-2"
                  >
                    <div className="md:col-span-5 flex items-center gap-3">
                      <h3 className="font-display text-xl font-medium tracking-tight text-ink transition-colors group-hover:text-accent">
                        {project.title}
                      </h3>
                    </div>
                    <p className="md:col-span-4 text-sm text-muted truncate">
                      {project.tech_stack.slice(0, 4).join(" · ")}
                    </p>
                    <div className="md:col-span-3 flex items-center md:justify-end gap-4 text-sm text-muted tabular-nums">
                      <span>{project.academic_year}</span>
                      <ArrowUpRight
                        size={18}
                        className="text-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent"
                      />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
