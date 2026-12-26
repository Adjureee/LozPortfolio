"use client";

import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import type { Achievement } from "@/lib/types";
import { MaskedReveal } from "@/components/public/masked-reveal";

export function AchievementsSection({
  achievements
}: {
  achievements: Achievement[] | null;
}) {
  if (!achievements || achievements.length === 0) return null;

  return (
    <section
      id="achievements"
      className="relative w-full border-b border-line bg-paper py-20 md:py-28"
    >
      <div className="mx-auto max-w-[1440px] px-5 md:px-10 lg:px-14">
        <div className="mb-12 md:mb-16 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-muted mb-3">
              03 / Recognition
            </p>
            <h2 className="font-display font-semibold text-4xl md:text-6xl tracking-[-0.035em] text-ink">
              <MaskedReveal text="Recognition" />
            </h2>
          </div>
          <span className="font-mono text-xs uppercase tracking-[0.2em] text-muted tabular-nums">
            {String(achievements.length).padStart(2, "0")} Highlights
          </span>
        </div>

        <div className="border-t border-line">
          {achievements.map((item, idx) => {
            const RowTag = item.url ? "a" : "div";
            const linkProps = item.url
              ? { href: item.url, target: "_blank", rel: "noreferrer" }
              : {};

            return (
              <RowTag
                key={item.id}
                {...linkProps}
                data-cursor={item.url ? "OPEN" : undefined}
                className="group grid grid-cols-1 md:grid-cols-12 items-start md:items-center gap-5 md:gap-8 border-b border-line py-7 md:py-9 transition-colors duration-200 hover:bg-surface/55 px-2 -mx-2"
              >
                <div className="md:col-span-2 flex md:flex-col gap-3 md:gap-1.5">
                  <span className="font-mono text-xs text-muted tabular-nums">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <span className="font-mono text-xs uppercase tracking-[0.16em] text-accent tabular-nums">
                    {item.date}
                  </span>
                </div>

                {item.image_url ? (
                  <div className="md:col-span-3 relative aspect-[16/10] w-full overflow-hidden border border-line bg-surface shrink-0">
                    <Image
                      src={item.image_url}
                      alt={item.title}
                      fill
                      sizes="(max-width: 768px) 92vw, 280px"
                      className="object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
                    />
                  </div>
                ) : (
                  <div className="hidden md:block md:col-span-3 aspect-[16/10] border border-line bg-surface" />
                )}

                <div className="md:col-span-6">
                  <h3 className="font-display font-semibold text-xl md:text-2xl leading-snug tracking-[-0.02em] text-ink transition-colors group-hover:text-accent">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm md:text-base leading-relaxed text-muted max-w-[58ch]">
                    {item.description}
                  </p>
                </div>

                <div className="hidden md:flex md:col-span-1 justify-end">
                  {item.url && (
                    <ArrowUpRight
                      size={18}
                      className="text-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent"
                    />
                  )}
                </div>
              </RowTag>
            );
          })}
        </div>
      </div>
    </section>
  );
}
