// Shared drawing helpers: 3D panel frame, tab, cables with flowing dashes and packets.
import { C, FRAME } from "./theme.ts";
import { baseline, measure, r, text } from "./text.ts";

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * A panel box with its 3D top and side faces, as in the reference: the top face leans right
 * and up from the top edge, the side face rises from the right edge.
 */
export function frame(b: Box, o: { border?: string; dashed?: boolean; cls?: string } = {}): string {
  const s = FRAME.stroke;
  const { depthX: dx, depthY: dy } = FRAME;
  const border = o.border ?? C.border;
  const { x, y, w, h } = b;
  const top = [
    [x, y], [x + dx, y - dy], [x + w + dx, y - dy], [x + w, y],
  ];
  const side = [
    [x + w, y], [x + w + dx, y - dy], [x + w + dx, y + h - dy], [x + w, y + h],
  ];
  const pts = (p: number[][]) => p.map(([a, c]) => `${r(a!)},${r(c!)}`).join(" ");
  const dash = o.dashed ? ` stroke-dasharray="4.5 3"` : "";
  return [
    `<rect x="${r(x + s / 2)}" y="${r(y + s / 2)}" width="${r(w - s)}" height="${r(h - s)}" fill="${C.face}" stroke="${border}" stroke-width="${s}"${dash}${o.cls ? ` class="${o.cls}"` : ""}/>`,
    `<polygon points="${pts(top)}" fill="${C.top}" stroke="${border}" stroke-width="${s}" stroke-linejoin="round"/>`,
    `<polygon points="${pts(side)}" fill="${C.side}" stroke="${border}" stroke-width="${s}" stroke-linejoin="round"/>`,
  ].join("");
}

/** Inner content box of a frame (inside border and padding). */
export function content(b: Box): Box {
  const s = FRAME.layoutBorder;
  return {
    x: b.x + s + FRAME.padX,
    y: b.y + s + FRAME.padTop,
    w: b.w - 2 * s - 2 * FRAME.padX,
    h: b.h - 2 * s - FRAME.padTop - FRAME.padBottom,
  };
}

/** Height of a frame whose content is `contentH` tall. */
export function frameHeight(contentH: number): number {
  return contentH + 2 * FRAME.layoutBorder + FRAME.padTop + FRAME.padBottom;
}

/** The label tab on a frame's top-left corner. */
export function tab(b: Box, label: string, variant: "ember" | "plain" = "plain"): string {
  const st = { family: "mono" as const, size: 12 };
  const w = measure(label, st) + 20;
  const x = b.x + FRAME.layoutBorder + 16;
  const y = b.y - 11;
  const bg = variant === "ember" ? C.ember : C.pod;
  const ink = variant === "ember" ? C.tabInk : C.muted;
  return (
    `<rect x="${r(x)}" y="${r(y)}" width="${r(w)}" height="22" rx="3" fill="${bg}"/>` +
    text(label, { ...st, x: x + 10, y: baseline(y + 2, 18, st), fill: ink })
  );
}

/** A cable along an SVG path: dark base, ember dashes that flow, optionally a packet riding it. */
export function cable(d: string, o: { packet?: { dur: number; begin: number }; dash?: string; opacity?: number } = {}): string {
  const dash = o.dash ?? "2 14";
  const op = o.opacity ?? 0.8;
  return (
    `<path d="${d}" fill="none" stroke="${C.cable}" stroke-width="1.5"/>` +
    `<path class="flow" d="${d}" fill="none" stroke="${C.ember}" stroke-width="1.5" stroke-dasharray="${dash}"${op !== 1 ? ` stroke-opacity="${op}"` : ""}/>` +
    (o.packet ? packet(d, o.packet.dur, o.packet.begin) : "")
  );
}

export function packet(d: string, dur: number, begin: number, radius = 2.6): string {
  return (
    `<circle class="pkt" r="${radius}" fill="${C.ember}">` +
    `<animateMotion dur="${dur.toFixed(2)}s" begin="${begin.toFixed(2)}s" repeatCount="indefinite" path="${d}"/></circle>`
  );
}

/** Vertical cable between two panels, with an optional label to its right. */
export function wire(x: number, y1: number, y2: number, label?: string): string {
  const d = `M${r(x)},${r(y1)} V${r(y2)}`;
  const st = { family: "mono" as const, size: 11 };
  return (
    `<g aria-hidden="true">${cable(d, { packet: { dur: 1.3, begin: -0.4 } })}` +
    (label ? text(label, { ...st, x: x + 12, y: baseline(y1 + 15, 16, st), fill: C.muted }) : "") +
    `</g>`
  );
}

/** Short horizontal arrow cable (metrics → hpa); (x, y) is its left end, vertically centred. */
export function hwire(x: number, y: number): string {
  return (
    `<g aria-hidden="true">` +
    `<line x1="${r(x + 2)}" y1="${r(y)}" x2="${r(x + 22)}" y2="${r(y)}" stroke="${C.cable}" stroke-width="1.5"/>` +
    `<line class="flow" x1="${r(x + 2)}" y1="${r(y)}" x2="${r(x + 22)}" y2="${r(y)}" stroke="${C.ember}" stroke-width="1.5" stroke-dasharray="2 6"/>` +
    `<path d="M${r(x + 20)} ${r(y - 4)} L${r(x + 26)} ${r(y)} L${r(x + 20)} ${r(y + 4)}" fill="none" stroke="${C.ember}" stroke-width="1.5"/>` +
    `</g>`
  );
}
