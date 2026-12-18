// Assembles the cluster from the panels, placed from one layout object so every cable that
// crosses between panels shares one x and meets both panel edges.
//
// GitHub ignores links inside an image, so the cluster is cut into horizontal slices stacked in
// the README, each its own SVG that can be wrapped in one link. Every slice is a viewBox crop of
// the same drawing: the pieces that overlap it, the full-height background, and the fonts it uses.
import type { RenderContext, Panel } from "./context.ts";
import { C, FRAME } from "./theme.ts";
import { CSS } from "./styles.ts";
import { fontFaceCss } from "./fonts.ts";
import { esc, resetGlyphs, usedGlyphs } from "./text.ts";
import { hwire, wire } from "./shapes.ts";
import { header, HEADER_H } from "./panels/header.ts";
import { aboutLink, controlPlane, controlPlaneGlow, GLOW_SPILL } from "./panels/controlPlane.ts";
import { racks } from "./panels/racks.ts";
import { featured } from "./panels/featured.ts";
import { metricsServer } from "./panels/metrics.ts";
import { hpa } from "./panels/hpa.ts";
import { languages } from "./panels/languages.ts";
import { conditions } from "./panels/conditions.ts";
import { ingress, INGRESS_ROW_GAP, INGRESS_ROW_H } from "./panels/ingress.ts";
import * as alt from "./alt.ts";
import { viewsAlt } from "../views.ts";

export const LAYOUT = {
  width: 846,
  padTop: 34,
  padRight: 40,
  padBottom: 32,
  padLeft: 24,
  wireH: 46, // cables between panels
  dropH: 18, // control plane → racks
  racksGap: 4, // racks floor area → rollout cable (as in the reference)
  colGap: 32, // two-column rows
  faceRise: 14, // room above a panel for its top face and tab; slices are cut here
};

export interface Wire {
  name: string;
  x: number;
  y1: number;
  y2: number;
}

export interface PlacedBox {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export class LayoutError extends Error {}

/**
 * Checks, against the boxes the panels were actually placed at, that every vertical cable
 * starts exactly on the bottom edge of a panel above and ends exactly on the top edge of a
 * panel below, at an x inside both rows' horizontal span, and that all cables share one x.
 */
export function checkWires(wires: Wire[], boxes: PlacedBox[]): void {
  const eq = (a: number, b: number) => Math.abs(a - b) < 0.01;
  const xs = new Set(wires.map((w) => w.x.toFixed(2)));
  if (xs.size > 1) throw new LayoutError(`cables between panels use different x positions: ${[...xs].join(", ")}`);
  for (const w of wires) {
    const spans = (b: PlacedBox) => w.x >= b.x - 0.01 && w.x <= b.x + b.w + 0.01;
    const rowSpan = (edge: (b: PlacedBox) => number, y: number) => {
      const row = boxes.filter((b) => eq(edge(b), y));
      if (row.length === 0) return false;
      const left = Math.min(...row.map((b) => b.x));
      const right = Math.max(...row.map((b) => b.x + b.w));
      return w.x >= left && w.x <= right && (row.length > 1 || row.some(spans));
    };
    if (!rowSpan((b) => b.y + b.h, w.y1)) throw new LayoutError(`cable "${w.name}" starts at (${w.x}, ${w.y1}), not on a panel's bottom edge`);
    if (!rowSpan((b) => b.y, w.y2)) throw new LayoutError(`cable "${w.name}" ends at (${w.x}, ${w.y2}), not on a panel's top edge`);
  }
}

/** A drawn piece of the cluster with the vertical band it occupies and the glyphs it uses. */
interface Piece {
  svg: string;
  css?: string;
  y0: number;
  y1: number;
  glyphs: Map<string, string>;
}

export interface SliceSpec {
  name: string; // file name part, e.g. "control-plane"
  y0: number;
  y1: number;
  href?: string;
  alt: string;
}

export interface Slice extends SliceSpec {
  svg: string;
}

export interface ClusterResult {
  slices: Slice[];
  height: number;
  wires: Wire[];
  boxes: PlacedBox[];
}

export async function renderCluster(ctx: RenderContext): Promise<ClusterResult> {
  const L = LAYOUT;
  const x0 = L.padLeft;
  const cw = L.width - L.padLeft - L.padRight;
  const centerX = x0 + cw / 2;
  const colW = (cw - L.colGap) / 2;
  const x1 = x0 + colW + L.colGap;

  const pieces: Piece[] = [];
  const wires: Wire[] = [];
  const boxes: PlacedBox[] = [];
  /** Draws one piece, recording the glyphs it used. */
  const draw = (y0: number, y1: number, fn: () => { svg: string; css?: string }) => {
    resetGlyphs();
    const out = fn();
    pieces.push({ ...out, y0, y1, glyphs: usedGlyphs() });
  };
  const place = (name: string, p: Panel, x: number, y: number, w: number, h = p.h) => {
    boxes.push({ name, x, y, w, h });
    draw(y - L.faceRise, y + h, () => p.render(x, y, w, h));
  };
  const cable = (name: string, y: number, label?: string) => {
    const w: Wire = { name, x: centerX, y1: y, y2: y + L.wireH };
    wires.push(w);
    draw(w.y1, w.y2, () => ({ svg: wire(w.x, w.y1, w.y2, label) }));
    return w.y2;
  };

  let y = L.padTop;
  draw(y, y + HEADER_H, () => header(ctx, x0 + 4, y));
  y += HEADER_H;

  const cpTop = y;
  const cp = controlPlane(ctx, cw);
  draw(y - GLOW_SPILL, y + cp.h + GLOW_SPILL, () => ({ svg: controlPlaneGlow(x0, cpTop, cw, cp.h) }));
  place("control-plane", cp, x0, y, cw);
  const cpBottom = y + cp.h;
  y = cpBottom + L.dropH;

  // The control plane's drop and the racks' cable trunk must be one line (the reference once had them 12 px apart).
  const racksTop = y;
  resetGlyphs();
  const rk = racks(ctx.config.racks, x0, racksTop, cw, cpBottom);
  pieces.push({ svg: rk.svg, y0: cpBottom, y1: racksTop + rk.h, glyphs: usedGlyphs() });
  if (Math.abs(rk.trunkX - centerX) > 0.01) {
    throw new LayoutError(`control-plane drop at x=${centerX} and rack cable trunk at x=${rk.trunkX} do not meet`);
  }
  boxes.push({ name: "racks", x: x0, y, w: cw - 8, h: rk.h + L.racksGap });
  y = cable("rollout", y + rk.h + L.racksGap, "rollout");

  const ftTop = y;
  const ft = featured(ctx, cw);
  place("featured", ft, x0, y, cw);
  y = cable("metrics scrape", y + ft.h, "metrics scrape");

  const row1Top = y;
  const ms = metricsServer(ctx);
  const hp = hpa(ctx);
  const row1H = Math.max(ms.h, hp.h);
  place("metrics-server", ms, x0, y, colW, row1H);
  place("hpa", hp, x1, y, colW, row1H);
  const arrowY = y + row1H / 2;
  draw(arrowY - 7, arrowY + 7, () => ({ svg: hwire(centerX - 8, arrowY) }));
  y = cable("metrics → languages", y + row1H);

  const row2Top = y;
  const lg = languages(ctx);
  const nc = conditions(ctx);
  const row2H = Math.max(lg.h, nc.h); // grows with the number of trophies; never clipped
  place("languages", lg, x0, y, colW, row2H);
  place("node conditions", nc, x1, y, colW, row2H);
  y = cable("egress", y + row2H, "egress");

  const igTop = y;
  const ig = ingress(ctx);
  place("ingress", ig, x0, y, cw);
  y += ig.h;

  checkWires(wires, boxes);
  const height = Math.ceil(y + L.padBottom);

  // Slice bands: cut in the gaps just above each panel's top face, and between ingress rows.
  const cut = (v: number) => Math.round(v);
  const rowsTop = igTop + FRAME.layoutBorder + FRAME.padTop;
  const pitch = INGRESS_ROW_H + INGRESS_ROW_GAP;
  const half = INGRESS_ROW_GAP / 2;
  const { config, stats } = ctx;
  const specs: SliceSpec[] = [
    { name: "header", y0: 0, y1: cut(cpTop - L.faceRise), alt: alt.headerAlt(config) },
    { name: "control-plane", y0: cut(cpTop - L.faceRise), y1: cut(cpBottom + L.dropH / 2), href: aboutLink(config)?.href, alt: alt.controlPlaneAlt(config) },
    { name: "racks", y0: cut(cpBottom + L.dropH / 2), y1: cut(ftTop - L.faceRise), alt: alt.racksAlt(config) },
    { name: "featured", y0: cut(ftTop - L.faceRise), y1: cut(row1Top - L.faceRise), href: config.featured.url, alt: alt.featuredAlt(config) },
    { name: "metrics", y0: cut(row1Top - L.faceRise), y1: cut(row2Top - L.faceRise), alt: alt.metricsAlt(stats) },
    { name: "languages", y0: cut(row2Top - L.faceRise), y1: cut(igTop - L.faceRise), alt: alt.languagesAlt(stats) },
    { name: "ingress", y0: cut(igTop - L.faceRise), y1: cut(rowsTop - half), alt: ctx.views === undefined ? "ingress/contact" : `ingress/contact. ${viewsAlt(ctx.views)}.` },
    ...config.links.map((l, i) => ({
      name: `route-${l.route}`,
      y0: cut(rowsTop + i * pitch - half),
      y1: cut(rowsTop + i * pitch + INGRESS_ROW_H + half),
      href: l.url,
      alt: l.label,
    })),
  ];
  const lastRouteEnd = specs.at(-1)!.y1;
  specs.push({ name: "footer", y0: lastRouteEnd, y1: height, alt: "" });
  checkSlices(specs, height);

  const slices: Slice[] = [];
  for (const s of specs) slices.push({ ...s, svg: await sliceSvg(s, pieces, height) });
  return { slices, height, wires, boxes };
}

/** Slices must tile the full height: contiguous, integer, non-empty bands. */
export function checkSlices(specs: Array<Pick<SliceSpec, "name" | "y0" | "y1">>, height: number): void {
  let at = 0;
  for (const s of specs) {
    if (!Number.isInteger(s.y0) || !Number.isInteger(s.y1)) throw new LayoutError(`slice "${s.name}" has fractional bounds ${s.y0}–${s.y1}`);
    if (s.y0 !== at) throw new LayoutError(`slice "${s.name}" starts at ${s.y0}, expected ${at} (gap or overlap)`);
    if (s.y1 <= s.y0) throw new LayoutError(`slice "${s.name}" is empty`);
    at = s.y1;
  }
  if (at !== height) throw new LayoutError(`slices end at ${at}, cluster is ${height} tall`);
}

async function sliceSvg(s: SliceSpec, pieces: Piece[], height: number): Promise<string> {
  const L = LAYOUT;
  const h = s.y1 - s.y0;
  const inBand = pieces.filter((p) => p.y0 < s.y1 && p.y1 > s.y0);
  const glyphs = new Map<string, string>();
  for (const p of inBand) for (const [k, v] of p.glyphs) glyphs.set(k, (glyphs.get(k) ?? "") + v);
  for (const [k, v] of glyphs) glyphs.set(k, [...new Set(v)].join(""));
  const fonts = await fontFaceCss(glyphs);
  const css = inBand.map((p) => p.css).filter(Boolean).join("\n");
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${L.width}" height="${h}" viewBox="0 ${s.y0} ${L.width} ${h}"${s.alt ? ` role="img" aria-label="${esc(s.alt)}"` : ` aria-hidden="true"`}>`,
    `<style>${fonts}\n${CSS}\n${css}</style>`,
    `<defs>`,
    `<pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="9" cy="9" r="1" fill="${C.dot}"/></pattern>`,
    `<filter id="glow22" x="-10%" y="-20%" width="120%" height="140%"><feGaussianBlur stdDeviation="9"/></filter>`,
    `<filter id="glow4" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="2.5"/></filter>`,
    `<linearGradient id="scan-grad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.link}" stop-opacity="0"/><stop offset=".5" stop-color="${C.link}" stop-opacity=".10"/><stop offset="1" stop-color="${C.link}" stop-opacity="0"/></linearGradient>`,
    `</defs>`,
    // Full-height background, so the rounded corners land on the first and last slices only.
    `<rect width="${L.width}" height="${height}" rx="8" fill="${C.page}"/>`,
    `<rect width="${L.width}" height="${height}" rx="8" fill="url(#dots)"/>`,
    inBand.map((p) => p.svg).join("\n"),
    `</svg>`,
  ].join("\n");
}
