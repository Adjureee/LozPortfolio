"use client";

import { useEffect, useRef } from "react";
import type { Media } from "./model";

/** The photo on its own, as large as the screen allows and never larger than the file. */
export function Inspector({ title, shots, at, onStep, onClose }: { title: string; shots: Media[]; at: number; onStep: (to: number) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), leave = useRef(onClose), pressed = useRef(false), shot = shots[at], caption = `${title}, ${shot.label}`;
  const step = (by: number) => shots.length > 1 && onStep((at + by + shots.length) % shots.length);
  useEffect(() => { leave.current = onClose; });
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    /* the browser's Back closes the photo instead of leaving the page */
    if (!history.state?.photo) history.pushState({ ...history.state, photo: true }, "");
    const back = () => leave.current();
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  return (
    <dialog
      ref={dialog} className="sg-inspector" aria-label={caption} onClose={() => (history.state?.photo ? history.back() : onClose())}
      /* a press beside the photo closes it, but not the end of the tap that opened it, which a phone still sends as a click */
      onPointerDown={(e) => { pressed.current = e.target === e.currentTarget; }}
      onClick={(e) => { if (pressed.current && e.target === e.currentTarget) e.currentTarget.close(); }}
      onKeyDown={(e) => { if (e.key === "ArrowRight") step(1); else if (e.key === "ArrowLeft") step(-1); }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={shot.url} src={shot.url} alt={caption} />
      <div>
        <p>{caption}</p>
        {shots.length > 1 && <><button type="button" onClick={() => step(-1)}>Previous</button><span>{at + 1} of {shots.length}</span><button type="button" onClick={() => step(1)}>Next</button></>}
        <button type="button" onClick={() => dialog.current?.close()}>Close</button>
      </div>
    </dialog>
  );
}
