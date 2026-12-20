"use client";

import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import type { Achievement } from "@/lib/types";

export function AchievementsSection({ achievements }: { achievements: Achievement[] | null }) {
  if (!achievements || achievements.length === 0) return null;

  return (
    <section id="achievements" className="w-full border-b border-line py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-6 md:px-10">
        <h2 className="font-display text-4xl md:text-6xl font-medium tracking-[-0.03em] text-ink mb-14">
          Recognition
        </h2>

        <div className="border-t border-line">
          {achievements.map((item) => {
            const Wrapper = item.url ? "a" : "div";
            const linkProps = item.url
              ? { href: item.url, target: "_blank", rel: "noreferrer" }
              : {};

            return (
              <Wrapper
                key={item.id}
                {...linkProps}
                className="group grid grid-cols-1 md:grid-cols-12 items-start md:items-center gap-6 border-b border-line py-8 transition-colors duration-200 hover:bg-surface/60 px-2 -mx-2"
              >
                <div className="md:col-span-2 text-sm text-muted tabular-nums">
                  {item.date}
                </div>

                {item.image_url && (
                  <div className="md:col-span-3 relative aspect-[16/10] w-full overflow-hidden border border-line bg-surface">
                    <Image
                      src={item.image_url}
                      alt={item.title}
                      fill
                      sizes="(max-width: 768px) 100vw, 240px"
                      className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                  </div>
                )}

                <div className={item.image_url ? "md:col-span-6" : "md:col-span-9"}>
                  <h3 className="font-display text-xl md:text-2xl font-medium tracking-tight text-ink transition-colors group-hover:text-accent">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-base leading-relaxed text-muted max-w-[60ch]">
                    {item.description}
                  </p>
                </div>

                <div className="hidden md:flex md:col-span-1 justify-end">
                  {item.url && (
                    <ArrowUpRight
                      size={20}
                      className="text-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent"
                    />
                  )}
                </div>
              </Wrapper>
            );
          })}
        </div>
      </div>
    </section>
  );
}
