// control-plane: configmap/about lines on the left, live coding GIF on the right, ember heartbeat border.
// An about line may mark one word as a link with [text](url); that word is drawn in the peach accent and
// the control-plane slice of the README links to the first such URL.
import type { Config } from "../../config.ts";
import type { Panel, RenderContext } from "../context.ts";
import { C } from "../theme.ts";
import { baseline, esc, measure, r, text, type Span } from "../text.ts";
import { content, frame, frameHeight, tab } from "../shapes.ts";

export const GIF_SIZE = 220; // square: the source GIF is square
const COL_GAP = 20;
const LINE_H = 21;
const ITEM_GAP = 8;

interface Word {
  t: string;
  href?: string;
}

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

/** Splits an about line into words, keeping which words are inside a [text](url) link. */
export function parseAbout(line: string): Word[] {
  const words: Word[] = [];
  let at = 0;
  const push = (s: string, href?: string) => {
    for (const t of s.split(/\s+/).filter(Boolean)) words.push(href ? { t, href } : { t });
  };
  for (const m of line.matchAll(LINK)) {
    push(line.slice(at, m.index));
    push(m[1]!, m[2]!);
    at = m.index! + m[0].length;
  }
  push(line.slice(at));
  return words;
}

/** The first link in the about lines: the control-plane slice links there. */
export function aboutLink(config: Config): { text: string; href: string } | undefined {
  for (const line of config.about) {
    const m = [...line.matchAll(LINK)][0];
    if (m) return { text: m[1]!, href: m[2]! };
  }
  return undefined;
}

/** Plain text of an about line, with link markup removed (for alt text). */
export function aboutPlain(line: string): string {
  return parseAbout(line).map((w) => w.t).join(" ");
}

function wrapWords(words: Word[], maxWidth: number, st: { family: "inter"; size: number }): Word[][] {
  const lines: Word[][] = [];
  let cur: Word[] = [];
  for (const w of words) {
    const next = [...cur, w];
    if (cur.length && measure(next.map((x) => x.t).join(" "), st) > maxWidth) {
      lines.push(cur);
      cur = [w];
    } else {
      cur = next;
    }
  }
  if (cur.length) lines.push(cur);
  return lines;
}

/** Groups a line's words into coloured spans: link words in peach, the rest in the default fill. */
function spans(line: Word[]): Span[] {
  const out: Span[] = [];
  line.forEach((w, i) => {
    const sep = i > 0 ? " " : "";
    const fill = w.href ? C.link : undefined;
    const last = out.at(-1);
    if (last && last.fill === fill) last.t += sep + w.t;
    else {
      if (sep) {
        if (last) last.t += sep;
        else out.push({ t: sep });
      }
      out.push(fill ? { t: w.t, fill } : { t: w.t });
    }
  });
  return out;
}

/** How far the heartbeat glow spills around the panel. */
export const GLOW_SPILL = 24;

/**
 * Heartbeat glow: a blurred ember plate behind the panel, pulsing. Drawn as its own piece so the
 * slices next to the control plane get the glow without also embedding the panel's GIF.
 */
export function controlPlaneGlow(x: number, y: number, w: number, h: number): string {
  return `<rect class="cpglow" x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" fill="${C.ember}" fill-opacity=".22" filter="url(#glow22)"/>`;
}

export function controlPlane(ctx: RenderContext, w: number): Panel {
  const inter15 = { family: "inter" as const, size: 15 };
  const mono12 = { family: "mono" as const, size: 12 };
  const bullet = "›";
  const bulletW = measure(bullet, inter15) + 8;
  const innerW = content({ x: 0, y: 0, w, h: 0 }).w;
  const leftW = innerW - GIF_SIZE - COL_GAP;
  const items = ctx.config.about.map((line) => wrapWords(parseAbout(line), leftW - bulletW, inter15));
  const linesH = items.reduce((s, it) => s + it.length * LINE_H, 0) + (items.length - 1) * ITEM_GAP;
  const leftH = 16 + 8 + linesH;
  const rightH = 16 + 6 + GIF_SIZE;

  return {
    h: frameHeight(Math.max(leftH, rightH)),
    render(x, y, w, h) {
      const box = { x, y, w, h };
      const c = content(box);
      const out: string[] = [];

      out.push(frame(box, { border: C.ember }));
      out.push(tab(box, "control-plane", "ember"));

      out.push(text("configmap/about", { ...mono12, x: c.x, y: baseline(c.y, 16, mono12), fill: C.muted }));
      let ly = c.y + 16 + 8;
      for (const lines of items) {
        out.push(text(bullet, { ...inter15, x: c.x, y: baseline(ly, LINE_H, inter15), fill: C.ember }));
        lines.forEach((line, i) => {
          out.push(text(spans(line), { ...inter15, x: c.x + bulletW, y: baseline(ly + i * LINE_H, LINE_H, inter15), fill: C.text }));
        });
        ly += lines.length * LINE_H + ITEM_GAP;
      }

      const gx = c.x + c.w - GIF_SIZE;
      out.push(`<circle class="rec" cx="${r(gx + 3.5)}" cy="${r(c.y + 8)}" r="3.5" fill="${C.rec}"/>`);
      out.push(text("kube-scheduler: live", { ...mono12, x: gx + 13, y: baseline(c.y, 16, mono12), fill: C.muted }));
      const gy = c.y + 16 + 6;
      out.push(`<clipPath id="gif-clip"><rect x="${r(gx)}" y="${r(gy)}" width="${GIF_SIZE}" height="${GIF_SIZE}" rx="6"/></clipPath>`);
      out.push(`<rect x="${r(gx)}" y="${r(gy)}" width="${GIF_SIZE}" height="${GIF_SIZE}" rx="6" fill="${C.pod}"/>`);
      out.push(`<image clip-path="url(#gif-clip)" x="${r(gx)}" y="${r(gy)}" width="${GIF_SIZE}" height="${GIF_SIZE}" preserveAspectRatio="xMidYMid meet" href="${esc(ctx.images.coding)}"/>`);
      return { svg: `<g aria-label="control-plane">${out.join("")}</g>` };
    },
  };
}
