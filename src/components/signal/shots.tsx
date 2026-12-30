"use client";

import Image from "next/image";
import { useState } from "react";
import { Inspector } from "./inspector";
import type { Media } from "./model";

/** The photos of a case study. Each one opens by itself, as sharp as the file is. */
export function Shots({ title, shots, part }: { title: string; shots: Media[]; /** Shows only the first one or only the others. Opened, one still leads to all of them. */ part?: "first" | "rest" }) {
  const [at, setAt] = useState<number | null>(null);
  return (
    <>
      <ul className="sg-shots" data-part={part}>
        {shots.map((m, i) => (part === undefined || (i === 0) === (part === "first")) && (
          <li key={m.url}>
            <button type="button" onClick={() => setAt(i)}>
              <Image src={m.url} alt={`${title}, ${m.label}`} width={1600} height={900} sizes={part ? "(max-width: 900px) 92vw, 54vw" : "(max-width: 700px) 46vw, 340px"} priority={part === "first"} />
              <span>{m.label}</span>
            </button>
          </li>
        ))}
      </ul>
      {at !== null && <Inspector title={title} shots={shots} at={at} onStep={setAt} onClose={() => setAt(null)} />}
    </>
  );
}
