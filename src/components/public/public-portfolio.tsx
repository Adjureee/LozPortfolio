"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { Repo } from "@/lib/github";
import type { RepoHistory } from "@/lib/evidence-rules";
import type { PortfolioData } from "@/lib/types";
import { CommandMenu } from "@/components/public/command-menu";
import { placesOf, unitsOf } from "@/components/signal/model";
import { SignalPortfolio } from "@/components/signal/signal-portfolio";

export function PublicPortfolio({ data, repos, histories, languages, madeWith }: { data: PortfolioData; repos: Repo[]; histories: Record<string, RepoHistory>; languages: Record<string, string[]>; madeWith: string[] }) {
  const router = useRouter();

  // Preserve secret admin triggers: typing "loz" or 5x click in bottom-right corner
  useEffect(() => {
    let sequence = "";
    let clicks = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      sequence = `${sequence}${event.key.toLowerCase()}`.slice(-3);
      if (sequence === "loz") router.push("/admin-login");
    };

    const onClick = (event: MouseEvent) => {
      const inHotspot =
        event.clientX > window.innerWidth - 52 &&
        event.clientY > window.innerHeight - 52;
      if (!inHotspot) return;
      clicks += 1;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        clicks = 0;
      }, 1600);
      if (clicks >= 5) router.push("/admin-login");
    };

    window.addEventListener("keydown", onKey);
    window.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("click", onClick);
      if (timer) clearTimeout(timer);
    };
  }, [router]);

  return (
    <>
      <SignalPortfolio data={data} repos={repos} histories={histories} languages={languages} madeWith={madeWith} />
      <CommandMenu projects={unitsOf(data.projects, repos)} contacts={data.contacts} places={placesOf(data, repos)} />
    </>
  );
}
