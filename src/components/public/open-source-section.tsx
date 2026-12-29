"use client";

import { ArrowUpRight, Star } from "lucide-react";
import type { Repo } from "@/lib/github";
import { MaskedReveal } from "@/components/public/masked-reveal";
import { useSound } from "@/components/providers/sound-provider";

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC"
});

function trackPointer(event: React.PointerEvent<HTMLElement>) {
  const rect = event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty("--spot-x", `${event.clientX - rect.left}px`);
  event.currentTarget.style.setProperty("--spot-y", `${event.clientY - rect.top}px`);
}

function Stars({ count }: { count: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-ink tabular-nums">
      <Star size={14} aria-hidden className="fill-accent text-accent" />
      {count}
      <span className="sr-only">{count === 1 ? "star" : "stars"} on GitHub</span>
    </span>
  );
}

function RepoMeta({ repo, showStars = true }: { repo: Repo; showStars?: boolean }) {
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
      {showStars && <Stars count={repo.stars} />}
      {repo.language && <span>{repo.language}</span>}
      <span>
        Updated <time dateTime={repo.pushedAt}>{dateFormat.format(new Date(repo.pushedAt))}</time>
      </span>
    </p>
  );
}

export function OpenSourceSection({ repos, profileUrl }: { repos: Repo[]; profileUrl?: string | null }) {
  const { playHover } = useSound();
  if (repos.length === 0) return null;

  const [lead, ...rest] = repos;
  const cardClass =
    "spotlight group relative border border-line bg-surface transition-colors duration-200 hover:border-accent";

  return (
    <section id="open-source" className="relative w-full border-b border-line bg-paper py-20 md:py-28">
      <div className="mx-auto max-w-[1440px] px-5 md:px-10 lg:px-14">
        <div className="mb-10 md:mb-14 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <h2 className="font-display font-semibold text-4xl md:text-6xl tracking-[-0.035em] text-ink">
            <MaskedReveal text="Open source" />
          </h2>
          {profileUrl && (
            <a
              href={profileUrl}
              target="_blank"
              rel="noreferrer"
              className="self-start py-1 text-sm text-muted underline underline-offset-4 decoration-line transition-colors hover:text-ink hover:decoration-accent md:self-auto"
            >
              Live from GitHub
            </a>
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <a
            href={lead.url}
            target="_blank"
            rel="noreferrer"
            onPointerMove={trackPointer}
            onMouseEnter={playHover}
            data-cursor="OPEN"
            className={`${cardClass} flex flex-col justify-between gap-10 p-6 md:p-9 ${
              rest.length > 0 ? "lg:col-span-7" : "lg:col-span-12"
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <h3 className="font-display text-3xl md:text-5xl font-semibold leading-none tracking-[-0.035em] text-ink [overflow-wrap:anywhere]">
                {lead.name}
              </h3>
              <ArrowUpRight
                size={22}
                aria-hidden
                className="shrink-0 text-muted transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent"
              />
            </div>
            <p className="flex items-end gap-4 text-ink">
              <span className="font-display text-[clamp(6rem,14vw,12rem)] font-bold leading-[0.78] tracking-[-0.06em] tabular-nums">
                {lead.stars}
              </span>
              <span className="inline-flex items-center gap-2 text-base text-muted">
                <Star size={18} aria-hidden className="fill-accent text-accent" />
                {lead.stars === 1 ? "star" : "stars"} on GitHub
              </span>
            </p>
            <div>
              <p className="mb-5 max-w-[46ch] text-base md:text-lg leading-relaxed text-ink/85">
                {lead.description}
              </p>
              <RepoMeta repo={lead} showStars={false} />
            </div>
          </a>

          {rest.length > 0 && (
            <div className="flex flex-col gap-6 lg:col-span-5">
              {rest.map((repo) => (
                <a
                  key={repo.name}
                  href={repo.url}
                  target="_blank"
                  rel="noreferrer"
                  onPointerMove={trackPointer}
                  onMouseEnter={playHover}
                  data-cursor="OPEN"
                  className={`${cardClass} flex-1 p-5 md:p-6`}
                >
                  <h3 className="font-display text-xl font-semibold tracking-[-0.02em] text-ink transition-colors group-hover:text-accent [overflow-wrap:anywhere]">
                    {repo.name}
                  </h3>
                  <p className="mb-4 mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{repo.description}</p>
                  <RepoMeta repo={repo} />
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
