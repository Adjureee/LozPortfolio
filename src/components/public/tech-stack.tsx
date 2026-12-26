"use client";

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
          <div key={`${item.name}-${idx}`} className="flex items-baseline gap-3 shrink-0">
            <span
              className={`font-display text-4xl sm:text-5xl md:text-6xl tracking-tight transition-colors duration-200 hover:text-accent ${
                idx % 2 === 1 ? "italic text-ink/85" : "text-ink"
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
  return (
    <section
      id="craft"
      className="marquee-track relative w-full overflow-x-clip border-b border-line bg-paper pt-20 pb-0 md:pt-24"
    >
      <div className="mx-auto max-w-[1440px] px-5 md:px-10 lg:px-14 mb-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-muted mb-3">
            Capabilities & Stack
          </p>
          <h2 className="font-display text-4xl md:text-6xl tracking-tight text-ink">
            Tools of the <span className="italic text-accent">craft</span>
          </h2>
        </div>
        <p className="text-sm text-muted max-w-[42ch]">
          Hover any row to pause. Selected technologies used across production web apps, APIs, and interactive prototypes.
        </p>
      </div>

      <div className="border-t border-line">
        <TickerRow items={rowOne} direction="left" />
        <TickerRow items={rowTwo} direction="right" />
      </div>
    </section>
  );
}
