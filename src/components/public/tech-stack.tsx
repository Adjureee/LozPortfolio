"use client";

const capabilities = [
  {
    group: "Frontend",
    items: [
      { name: "React", logo: "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/react/react-original.svg" },
      { name: "Next.js", logo: "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/nextjs/nextjs-original.svg" },
      { name: "TypeScript", logo: "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/typescript/typescript-original.svg" },
      { name: "Tailwind CSS", logo: "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/tailwindcss/tailwindcss-original.svg" },
      { name: "Figma", logo: "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/figma/figma-original.svg" }
    ]
  },
  {
    group: "Backend & Data",
    items: [
      { name: "Node.js", logo: "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/nodejs/nodejs-original.svg" },
      { name: "Supabase", logo: "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/supabase/supabase-original.svg" },
      { name: "PostgreSQL", logo: "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/postgresql/postgresql-original.svg" },
      { name: "MySQL", logo: "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/mysql/mysql-original.svg" },
      { name: "PHP", logo: "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/php/php-original.svg" }
    ]
  },
  {
    group: "Languages & Tools",
    items: [
      { name: "Python", logo: "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/python/python-original.svg" },
      { name: "Java", logo: "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/java/java-original.svg" },
      { name: "Dart", logo: "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/dart/dart-original.svg" },
      { name: "Git", logo: "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/git/git-original.svg" }
    ]
  }
];

export function TechStackSection() {
  return (
    <section id="craft" className="w-full border-b border-line py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-6 md:px-10">
        <h2 className="font-display text-4xl md:text-6xl font-medium tracking-[-0.03em] text-ink mb-14">
          Capabilities
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 border-t border-line">
          {capabilities.map((column, colIdx) => (
            <div
              key={column.group}
              className={`py-8 md:py-10 ${
                colIdx > 0 ? "border-t md:border-t-0 md:border-l border-line md:pl-8 lg:pl-10" : "md:pr-8 lg:pr-10"
              } ${colIdx === 1 ? "md:pr-8 lg:pr-10" : ""}`}
            >
              <h3 className="text-sm font-medium text-muted mb-6">{column.group}</h3>
              <ul className="space-y-4">
                {column.items.map((tech) => (
                  <li
                    key={tech.name}
                    className="group flex items-center gap-3.5 text-base font-medium text-ink transition-colors hover:text-accent"
                  >
                    <img
                      src={tech.logo}
                      alt=""
                      width={22}
                      height={22}
                      loading="lazy"
                      className="size-[22px] object-contain grayscale opacity-75 transition-opacity duration-200 group-hover:grayscale-0 group-hover:opacity-100"
                    />
                    <span>{tech.name}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
