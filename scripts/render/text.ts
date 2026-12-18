// Text measurement (HarfBuzz, so widths match the embedded fonts) and the <text> helper.
// Every string drawn goes through here, which records the glyphs each face needs for subsetting.
import { readFileSync } from "node:fs";
import * as hb from "harfbuzzjs";
import { FONT_FILES, FONT_STACK, type Family, type Weight } from "./theme.ts";

interface Face {
  font: hb.Font;
  upem: number;
  ascender: number; // in em
  descender: number; // in em, positive
}

const faces = new Map<string, Face>();
const used = new Map<string, Set<string>>();

const key = (family: Family, weight: Weight) => `${family}-${weight}`;

function face(family: Family, weight: Weight): Face {
  const k = key(family, weight);
  let f = faces.get(k);
  if (!f) {
    const file = FONT_FILES[k];
    if (!file) throw new Error(`No font file for ${k}`);
    const hbFace = new hb.Face(new hb.Blob(readFileSync(file)));
    const font = new hb.Font(hbFace);
    const ext = font.hExtents();
    f = { font, upem: hbFace.upem, ascender: ext.ascender / hbFace.upem, descender: -ext.descender / hbFace.upem };
    faces.set(k, f);
  }
  return f;
}

export interface Style {
  family: Family;
  size: number;
  weight?: Weight;
  letterSpacing?: number;
}

/** Advance width in px, including kerning and letter-spacing (applied after every character, as CSS does). */
export function measure(s: string, st: Style): number {
  if (s === "") return 0;
  const f = face(st.family, st.weight ?? 400);
  const buf = new hb.Buffer();
  buf.addText(s);
  buf.guessSegmentProperties();
  hb.shape(f.font, buf);
  const units = buf.getGlyphPositions().reduce((sum, p) => sum + p.xAdvance, 0);
  return (units / f.upem) * st.size + (st.letterSpacing ?? 0) * [...s].length;
}

/** Baseline y for text vertically centred in a CSS line box starting at `top`, as browsers place it. */
export function baseline(top: number, lineHeight: number, st: Style): number {
  const f = face(st.family, st.weight ?? 400);
  const content = (f.ascender + f.descender) * st.size;
  return top + (lineHeight - content) / 2 + f.ascender * st.size;
}

/** Greedy word wrap to a max width. */
export function wrap(s: string, maxWidth: number, st: Style): string[] {
  const words = s.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (line && measure(next, st) > maxWidth) {
      lines.push(line);
      line = w;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Truncates with an ellipsis so the string fits maxWidth. */
export function ellipsize(s: string, maxWidth: number, st: Style): string {
  if (measure(s, st) <= maxWidth) return s;
  let chars = [...s];
  while (chars.length > 1 && measure(chars.join("") + "…", st) > maxWidth) chars = chars.slice(0, -1);
  return chars.join("").trimEnd() + "…";
}

export function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function record(s: string, family: Family, weight: Weight): void {
  const k = key(family, weight);
  let set = used.get(k);
  if (!set) used.set(k, (set = new Set()));
  for (const ch of s) set.add(ch);
}

/** Characters drawn per face so far, for subsetting. */
export function usedGlyphs(): Map<string, string> {
  return new Map([...used].map(([k, set]) => [k, [...set].join("")]));
}

export function resetGlyphs(): void {
  used.clear();
}

export interface Span {
  t: string;
  fill?: string;
  weight?: Weight;
}

export interface TextOpts extends Style {
  x: number;
  y: number; // baseline
  fill: string;
  anchor?: "start" | "middle" | "end";
  cls?: string;
  attrs?: string; // extra raw attributes
}

/** A <text> element; `content` may be a string or coloured spans that flow inline. */
export function text(content: string | Span[], o: TextOpts): string {
  const weight = o.weight ?? 400;
  const spans: Span[] = typeof content === "string" ? [{ t: content }] : content;
  for (const s of spans) record(s.t, o.family, s.weight ?? weight);
  const inner = spans
    .map((s) => {
      if (!s.fill && !s.weight) return esc(s.t);
      const a = [s.fill ? `fill="${s.fill}"` : "", s.weight ? `font-weight="${s.weight}"` : ""].filter(Boolean).join(" ");
      return `<tspan ${a}>${esc(s.t)}</tspan>`;
    })
    .join("");
  const attrs = [
    `x="${r(o.x)}"`,
    `y="${r(o.y)}"`,
    `font-family="${esc(FONT_STACK[o.family])}"`,
    `font-size="${o.size}"`,
    weight !== 400 ? `font-weight="${weight}"` : "",
    o.letterSpacing ? `letter-spacing="${o.letterSpacing}"` : "",
    `fill="${o.fill}"`,
    o.anchor && o.anchor !== "start" ? `text-anchor="${o.anchor}"` : "",
    o.cls ? `class="${o.cls}"` : "",
    o.attrs ?? "",
  ].filter(Boolean);
  return `<text ${attrs.join(" ")} xml:space="preserve">${inner}</text>`;
}

/** Rounds coordinates to 2 decimals to keep the SVG small. */
export function r(n: number): string {
  return String(Math.round(n * 100) / 100);
}
