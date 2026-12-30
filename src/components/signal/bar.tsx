"use client";

import Link from "next/link";
import type { Ref } from "react";
import { openCommandMenu } from "@/components/public/command-menu";
import { HOME, type PLACES, type Place, type Route } from "./model";

/** The name, the places and the menu. With `onGo` the page changes places itself; `away` is for a page beside the home page. */
export function Bar({ ref, name, places, at, away, onGo }: { ref?: Ref<HTMLElement>; name: string; places: typeof PLACES; at?: Place; away?: boolean; onGo?: (to: Route) => void }) {
  const A = away ? Link : "a", root = away ? "/" : "";
  const go = (to: Route) => (e: { preventDefault: () => void }) => { if (!onGo) return; e.preventDefault(); onGo(to); };
  return (
    <header ref={ref} className="sg-bar">
      <A href={`${root}#home`} className="sg-name" onClick={go(HOME)}>{name}</A>
      <nav aria-label="Places">
        {places.map((p) => <A key={p.place} href={`${root}#${p.anchor}`} aria-current={p.place === at ? "page" : undefined} onClick={go({ place: p.place, unit: null })}>{p.label}</A>)}
      </nav>
      <button type="button" className="sg-menu" title="Ctrl K or ⌘K" onClick={openCommandMenu}>Menu</button>
    </header>
  );
}
