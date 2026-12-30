/* Where every letter of a tool definition stands on the page of lights. No drawing here: `wide` says how wide a letter is, for a text one unit high. */
import type { Hit } from "./index";

export type Weight = 400 | 500 | 600;
export type Wide = (letter: string, weight: Weight) => number;
/** Letters `from` up to `to` of a text. `xs` is the left edge of each, and the right edge of the last; `y` is what they stand on. */
export type Line = { from: number; to: number; xs: number[]; y: number };
export type Block = { text: string; size: number; weight: Weight; lines: Line[] };

/** From one line down to the next, for a text one unit high. */
export const LEAD = 1.36;
const SIZES = [10.6, 9.4, 8.3, 7.4, 6.6, 5.9, 5.2, 4.6, 4.1, 3.6, 3.2, 2.8, 2.45, 2.15, 1.9];

/** Breaks a text into lines, after a space where there is one. */
export function wrap(text: string, size: number, weight: Weight, room: number, wide: Wide): Omit<Line, "y">[] {
  const lines: Omit<Line, "y">[] = [];
  let from = 0, xs = [0], gap = -1;
  const end = (to: number) => { lines.push({ from, to, xs: xs.slice(0, to - from + 1) }); from = to; };
  for (let i = 0; i < text.length;) {
    const letter = String.fromCodePoint(text.codePointAt(i)!), last = i + letter.length, w = letter === "\n" ? 0 : wide(letter, weight) * size;
    if (xs.at(-1)! + w > room && letter !== " " && i > from) {
      /* what was already on this line after the break moves down */
      const at = gap > from ? gap : i, moved = xs.slice(at - from), left = moved[0];
      end(at);
      xs = moved.map((x) => x - left);
      gap = -1;
    }
    for (let k = i + 1; k <= last; k++) xs.push(xs.at(-1)! + (k === last ? w : 0));
    if (letter === " ") gap = last;
    i = last;
    if (letter === "\n") { end(i); xs = [0]; gap = -1; }
  }
  end(text.length);
  return lines;
}

/** A text as large as fits in a box, from its top left corner. When even the smallest does not fit, the part around the first hit is kept. */
export function fill(text: string, weight: Weight, x: number, top: number, room: number, high: number, wide: Wide, hits: Hit[]): Block {
  let size = 0, lines: Omit<Line, "y">[] = [];
  for (size of SIZES) if ((lines = wrap(text, size, weight, room, wide)).length * size * LEAD <= high) break;
  const most = Math.max(1, Math.floor(high / (size * LEAD))), first = hits.length ? lines.findIndex((l) => hits[0][0] < l.to) : 0, start = Math.max(0, Math.min(first < most ? 0 : first - 1, lines.length - most));
  return { text, size, weight, lines: lines.slice(start, start + most).map((l, i) => ({ ...l, xs: l.xs.map((v) => v + x), y: top - size * (1 + i * LEAD) })) };
}

/** Where the caret stands before a letter. */
export function seatOf(block: Block, index: number): [x: number, y: number] {
  const line = block.lines.findLast((l) => l.from <= index) ?? block.lines[0];
  return [line.xs[Math.max(0, Math.min(index - line.from, line.xs.length - 1))], line.y];
}

/** The place between two letters that is nearest to a point. */
export function indexAt(block: Block, x: number, y: number): number {
  const middle = (l: Line) => Math.abs(l.y + block.size * 0.3 - y), line = block.lines.reduce((a, b) => (middle(b) < middle(a) ? b : a));
  let best = 0;
  line.xs.forEach((v, i) => { if (Math.abs(v - x) < Math.abs(line.xs[best] - x)) best = i; });
  return line.from + best;
}
