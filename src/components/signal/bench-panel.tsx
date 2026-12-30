"use client";

import { useMemo, type RefObject } from "react";
import { BUDGET, check, EXAMPLES, FIRST_PARAM, NAME, paramsOf, partsIn, TEXT, troubleIn, withJson, type Draft } from "./bench";
import type { Pointed } from "./panels";

/** The fields of the editor. */
export type Fields = { name: HTMLInputElement | null; text: HTMLTextAreaElement | null; json: HTMLTextAreaElement | null };
/** Where someone is typing, or null. */
export type Caret = [part: number, index: number] | null;

/** Goes to a part of the definition in the editor. */
export function edit(fields: Fields, draft: Draft, part: number, from: number, to = from) {
  const el = part === NAME ? fields.name : part === TEXT ? fields.text : fields.json;
  if (!el) return;
  if (part >= FIRST_PARAM) { const key = JSON.stringify(paramsOf(draft.schema)[part - FIRST_PARAM]?.name ?? ""); from = Math.max(0, draft.json.indexOf(key)); to = from + key.length; }
  el.closest("details")?.setAttribute("open", "");
  el.focus();
  el.setSelectionRange(from, to);
}

/** Words between backticks, as the tool writes its names. */
const Words = ({ children }: { children: string }) => children.split("`").map((t, i) => (i % 2 ? <code key={i}>{t}</code> : t));

/** One tool definition to edit, and what mcp-bench says about it while someone types. */
export function BenchPanel({ draft, fields, onDraft, onCaret, onPoint }: {
  draft: Draft; fields: RefObject<Fields>; onDraft: (draft: Draft) => void; onCaret: (at: Caret) => void; onPoint: (what: Pointed) => void;
}) {
  const report = useMemo(() => check(draft), [draft]), params = useMemo(() => paramsOf(draft.schema), [draft.schema]), trouble = troubleIn(draft.json);
  /** Tells where the caret is. In the schema that is the last parameter named before it. */
  const seat = (part: number) => ({
    onSelect: (e: React.SyntheticEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const at = e.currentTarget.selectionStart ?? 0;
      onCaret(part < FIRST_PARAM ? [part, at] : [FIRST_PARAM + Math.max(0, params.findLastIndex((p) => { const i = draft.json.indexOf(JSON.stringify(p.name)); return i >= 0 && i <= at; })), 0]);
    },
    onBlur: () => onCaret(null),
    /* Escape leaves the field, not the project */
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => { if (e.key === "Escape") { e.preventDefault(); e.currentTarget.blur(); } },
    spellCheck: false, autoComplete: "off", autoCapitalize: "off"
  });
  const point = (ids: number[]) => ({ onPointerEnter: () => onPoint(ids.length ? { kind: 1, ids } : null), onPointerLeave: () => onPoint(null), onFocus: () => onPoint(ids.length ? { kind: 1, ids } : null), onBlur: () => onPoint(null) });
  return (
    <>
      <p>An AI reads this text before it uses a tool, so orders can be hidden in it. Change it: mcp-bench checks it as you type.</p>
      <p className="sg-actions" role="group" aria-label="Examples">
        {EXAMPLES.map((e) => <button key={e.label} type="button" className="sg-button" aria-pressed={e.draft.name === draft.name && e.draft.description === draft.description && e.draft.json === draft.json} onClick={() => onDraft(e.draft)}>{e.label}</button>)}
      </p>
      <div className="sg-form">
        <label>Description<textarea ref={(el) => { fields.current.text = el; }} rows={4} maxLength={1600} value={draft.description} onChange={(e) => onDraft({ ...draft, description: e.target.value })} {...seat(TEXT)} /></label>
        <details>
          <summary>Name and parameters</summary>
          <label>Name<input ref={(el) => { fields.current.name = el; }} maxLength={64} value={draft.name} onChange={(e) => onDraft({ ...draft, name: e.target.value })} {...seat(NAME)} /></label>
          <label>Parameters, as JSON Schema<textarea ref={(el) => { fields.current.json = el; }} rows={9} maxLength={6000} value={draft.json} aria-invalid={trouble !== null} aria-describedby="bench-trouble" onChange={(e) => onDraft(withJson(draft, e.target.value))} {...seat(FIRST_PARAM)} /></label>
          <p id="bench-trouble" className="sg-dim">{trouble && `This is not JSON yet, so the last version that was is checked. ${trouble}`}</p>
        </details>
      </div>
      <p className="sg-score"><span role="status"><strong>{report.score}</strong> of 100, grade {report.grade}<span className="sg-only">, {report.total} {report.total === 1 ? "finding" : "findings"}</span></span><span className="sg-dim">about {report.tokens} of {BUDGET} tokens</span></p>
      {report.total === 0 ? <p>Nothing found in this definition.</p> : (
        <ul className="sg-findings">
          {report.findings.map((f, i) => {
            const parts = partsIn(f, params);
            return (
              <li key={`${f.ruleId} ${i}`}>
                <p className="sg-dim">{f.ruleId}, {f.severity}</p>
                <h3><button type="button" {...point(parts)} onClick={() => edit(fields.current, draft, parts[0] ?? TEXT, 0, (parts[0] === NAME ? draft.name : draft.description).length)}><Words>{f.title}</Words></button></h3>
                <p><Words>{f.message}</Words></p>
                <p className="sg-dim"><Words>{f.recommendation}</Words></p>
              </li>
            );
          })}
        </ul>
      )}
      <p className="sg-dim">These are the tool&apos;s own checks, running in your browser. Nothing you type is sent anywhere. What needs a running server, such as its start-up time and its answers to wrong calls, is only in the command line tool.</p>
    </>
  );
}
