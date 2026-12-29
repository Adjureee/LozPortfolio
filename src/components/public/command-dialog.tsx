"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useLenis } from "lenis/react";
import { Search } from "lucide-react";
import type { ContactSettings } from "@/lib/types";
import { isCommandShortcut } from "@/components/public/command-menu";
import { useSound } from "@/components/providers/sound-provider";
import type { PLACES } from "@/components/signal/model";

export type CommandMenuProps = {
  projects: { id: string; title: string }[];
  contacts?: ContactSettings | null;
  places: typeof PLACES;
};

type Command = { group: string; label: string; hint?: string; keywords?: string; run: () => void };

export function CommandDialog({
  projects,
  contacts,
  places,
  onClose
}: CommandMenuProps & { onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const listId = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const router = useRouter();
  /** There the address picks what is shown, without loading a page. */
  const home = usePathname() === "/";
  const lenis = useLenis();
  const { isMuted, toggleMute } = useSound();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  useEffect(() => {
    lenis?.stop();
    return () => lenis?.start();
  }, [lenis]);

  const commands = useMemo<Command[]>(() => {
    const goTo = (id: string) => { if (home) location.hash = id; else router.push(`/#${id}`); };
    const visit = (url: string) => () => {
      window.open(url, "_blank", "noopener,noreferrer");
    };
    const links = [
      ["GitHub", contacts?.github_url],
      ["LinkedIn", contacts?.linkedin_url],
      ["Résumé", contacts?.resume_url]
    ] as const;

    return [
      ...places.map(({ anchor, label }) => ({ group: "Go to", label, run: () => goTo(anchor) })),
      ...projects.map(({ id, title }) => ({
        group: "Projects",
        label: title,
        run: () => { if (home) location.hash = `work/${encodeURIComponent(id)}`; else router.push(`/project/${id}`); }
      })),
      ...links.flatMap(([label, url]) =>
        url ? [{ group: "Links", label, keywords: "resume cv profile", hint: "New tab", run: visit(url) }] : []
      ),
      { group: "Actions", label: isMuted ? "Turn music on" : "Turn music off", keywords: "sound audio mute", run: toggleMute }
    ];
  }, [contacts, home, isMuted, places, projects, router, toggleMute]);

  const results = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return commands.filter(({ group, label, keywords = "" }) => {
      const text = `${group} ${label} ${keywords}`.toLowerCase();
      return words.every((word) => text.includes(word));
    });
  }, [commands, query]);

  const optionId = (index: number) => `${listId}-${index}`;

  const move = (index: number) => {
    if (results.length === 0) return;
    const next = (index + results.length) % results.length;
    setActive(next);
    document.getElementById(optionId(next))?.scrollIntoView({ block: "nearest" });
  };

  const run = (command: Command | undefined) => {
    if (!command) return;
    dialogRef.current?.close();
    command.run();
  };

  const onInputKeyDown = (event: React.KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown") move(active + 1);
    else if (event.key === "ArrowUp") move(active - 1);
    else if (event.key === "Enter") run(results[active]);
    else return;
    event.preventDefault();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label="Command menu"
      onClose={onClose}
      onKeyDown={(event) => {
        if (isCommandShortcut(event)) {
          event.preventDefault();
          event.currentTarget.close();
        }
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className="command-menu mx-auto mt-[14vh] w-[min(38rem,calc(100vw-2rem))] max-w-none border border-line bg-paper p-0 text-ink shadow-[0_32px_80px_rgba(0,0,0,0.45)] backdrop:bg-black/55"
    >
      <div className="flex items-center gap-3 border-b border-line px-5">
        <Search size={17} aria-hidden className="shrink-0 text-muted" />
        <input
          autoFocus
          type="text"
          role="combobox"
          aria-label="Search commands"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={results.length > 0 ? optionId(active) : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck={false}
          placeholder="Where to?"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onInputKeyDown}
          // The caret and highlighted option show focus; this input never loses it
          style={{ outline: "none" }}
          className="w-full bg-transparent py-4 text-base text-ink placeholder:text-muted"
        />
        <kbd className="shrink-0 border border-line px-1.5 py-0.5 font-sans text-xs text-muted">Esc</kbd>
      </div>

      <div id={listId} role="listbox" aria-label="Commands" data-lenis-prevent className="max-h-[50vh] overflow-y-auto overscroll-contain p-2">
        {results.map((command, index) => (
          <div key={`${command.group}-${command.label}`} role="presentation">
            {command.group !== results[index - 1]?.group && (
              <p role="presentation" className="px-3 pb-1 pt-3 text-xs text-muted">
                {command.group}
              </p>
            )}
            <div
              id={optionId(index)}
              role="option"
              aria-selected={index === active}
              onPointerMove={() => setActive(index)}
              onClick={() => run(command)}
              className={`flex cursor-pointer items-center justify-between gap-4 px-3 py-2.5 text-sm ${
                index === active ? "bg-ink text-paper" : "text-ink"
              }`}
            >
              <span className="truncate">{command.label}</span>
              {command.hint && <span className="shrink-0 text-xs opacity-70">{command.hint}</span>}
            </div>
          </div>
        ))}
      </div>
      <p role="status" className={results.length === 0 ? "px-5 pb-6 pt-2 text-sm text-muted" : "sr-only"}>
        {results.length === 0 ? "Nothing matches that. Try the name of a project." : `${results.length} results`}
      </p>
    </dialog>
  );
}
