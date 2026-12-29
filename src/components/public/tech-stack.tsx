"use client";

import { useState } from "react";
import { Pause, Play } from "lucide-react";

const rowOne = [
  { name: "React", group: "UI" },
  { name: "Next.js", group: "Framework" },
  { name: "TypeScript", group: "Language" },
  { name: "Tailwind CSS", group: "Styling" },
  { name: "Framer Motion", group: "Motion" },
  { name: "GSAP", group: "Choreography" },
  { name: "Figma", group: "Design" }
];

const rowTwo = [
  { name: "Node.js", group: "Runtime" },
  { name: "Supabase", group: "Backend" },
  { name: "PostgreSQL", group: "Database" },
  { name: "MySQL", group: "Database" },
  { name: "PHP", group: "Backend" },
  { name: "Java", group: "Systems" },
  { name: "Python", group: "Scripting" },
  { name: "Dart", group: "Mobile" },
  { name: "Git", group: "Workflow" }
];

function TickerRow({
  items,
  direction
}: {
  items: { name: string; group: string }[];
  direction: "left" | "right";
}) {
  const repeated = [...items, ...items];
  return (
    <div className="overflow-hidden border-b border-line py-6 md:py-8">
      <div
        className={`flex w-max items-baseline gap-10 md:gap-16 ${
          direction === "left" ? "animate-marquee-left" : "animate-marquee-right"
        }`}
      >
        {repeated.map((item, idx) => (
          <div
            key={`${item.name}-${idx}`}
            aria-hidden={idx >= items.length || undefined}
            className="flex items-baseline gap-3 shrink-0"
          >
            <span
              className={`font-display font-semibold text-3xl sm:text-4xl md:text-5xl tracking-[-0.03em] transition-colors duration-200 hover:text-accent ${
                idx % 2 === 1 ? "text-ink/70" : "text-ink"
              }`}
            >
              {item.name}
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
              {item.group}
            </span>
            <span aria-hidden className="ml-6 text-line text-xl select-none">
              /
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TechStackSection() {
  const [paused, setPaused] = useState(false);

  return (
    <section
      id="craft"
      className={`marquee-track relative w-full overflow-x-clip border-b border-line bg-paper pt-20 pb-0 md:pt-24 ${
        paused ? "marquee-paused" : ""
      }`}
    >
      <div className="mx-auto max-w-[1440px] px-5 md:px-10 lg:px-14 mb-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <h2 className="font-display font-semibold text-4xl md:text-6xl tracking-[-0.035em] text-ink">
          Capabilities
        </h2>
        <div className="flex items-end gap-5">
          <p className="text-sm text-muted max-w-[42ch]">
            Technologies I use across web apps, APIs, and interactive prototypes.
          </p>
          <button
            type="button"
            onClick={() => setPaused((prev) => !prev)}
            aria-label={paused ? "Play scrolling list" : "Pause scrolling list"}
            className="shrink-0 border border-line p-2.5 text-muted transition-colors hover:border-accent hover:text-ink motion-reduce:hidden"
          >
            {paused ? <Play size={15} /> : <Pause size={15} />}
          </button>
        </div>
      </div>

      <div className="border-t border-line [mask-image:linear-gradient(to_right,transparent,black_7%,black_93%,transparent)]">
        <TickerRow items={rowOne} direction="left" />
        <TickerRow items={rowTwo} direction="right" />
      </div>
    </section>
  );
}
