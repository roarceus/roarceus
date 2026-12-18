// Assembles cluster.svg from the panels, placed from one layout object so every cable that
// crosses between panels shares one x and meets both panel edges.
import type { RenderContext, Panel } from "./context.ts";
import { C } from "./theme.ts";
import { CSS } from "./styles.ts";
import { fontFaceCss } from "./fonts.ts";
import { resetGlyphs, usedGlyphs } from "./text.ts";
import { hwire, wire } from "./shapes.ts";
import { header, HEADER_H } from "./panels/header.ts";
import { controlPlane } from "./panels/controlPlane.ts";
import { racks } from "./panels/racks.ts";
import { featured } from "./panels/featured.ts";
import { metricsServer } from "./panels/metrics.ts";
import { hpa } from "./panels/hpa.ts";
import { languages } from "./panels/languages.ts";
import { conditions } from "./panels/conditions.ts";
import { ingress } from "./panels/ingress.ts";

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

export interface ClusterResult {
  svg: string;
  height: number;
  wires: Wire[];
  boxes: PlacedBox[];
}

export async function renderCluster(ctx: RenderContext, alt: string): Promise<ClusterResult> {
  resetGlyphs();
  const L = LAYOUT;
  const x0 = L.padLeft;
  const cw = L.width - L.padLeft - L.padRight;
  const centerX = x0 + cw / 2;
  const colW = (cw - L.colGap) / 2;
  const x1 = x0 + colW + L.colGap;

  const body: string[] = [];
  const css: string[] = [];
  const wires: Wire[] = [];
  const boxes: PlacedBox[] = [];
  const place = (name: string, p: Panel, x: number, y: number, w: number, h = p.h) => {
    const out = p.render(x, y, w, h);
    boxes.push({ name, x, y, w, h });
    body.push(out.svg);
    if (out.css) css.push(out.css);
  };
  const cable = (name: string, y: number, label?: string) => {
    const w: Wire = { name, x: centerX, y1: y, y2: y + L.wireH };
    wires.push(w);
    body.push(wire(w.x, w.y1, w.y2, label));
    return w.y2;
  };

  let y = L.padTop;
  const hd = header(ctx, x0 + 4, y);
  body.push(hd.svg);
  css.push(hd.css);
  y += HEADER_H;

  const cp = controlPlane(ctx, cw);
  place("control-plane", cp, x0, y, cw);
  const cpBottom = y + cp.h;
  y = cpBottom + L.dropH;

  // The control plane's drop and the racks' cable trunk must be one line (the reference once had them 12 px apart).
  const rk = racks(ctx.config.racks, x0, y, cw, cpBottom);
  if (Math.abs(rk.trunkX - (x0 + cw / 2)) > 0.01) {
    throw new LayoutError(`control-plane drop at x=${x0 + cw / 2} and rack cable trunk at x=${rk.trunkX} do not meet`);
  }
  body.push(rk.svg);
  boxes.push({ name: "racks", x: x0, y, w: cw - 8, h: rk.h + L.racksGap });
  y = cable("rollout", y + rk.h + L.racksGap, "rollout");

  const ft = featured(ctx, cw);
  place("featured", ft, x0, y, cw);
  y = cable("metrics scrape", y + ft.h, "metrics scrape");

  const ms = metricsServer(ctx);
  const hp = hpa(ctx);
  const row1H = Math.max(ms.h, hp.h);
  place("metrics-server", ms, x0, y, colW, row1H);
  place("hpa", hp, x1, y, colW, row1H);
  body.push(hwire(centerX - 8, y + row1H / 2));
  y = cable("metrics → languages", y + row1H);

  const lg = languages(ctx);
  const nc = conditions(ctx);
  const row2H = Math.max(lg.h, nc.h); // grows with the number of trophies; never clipped
  place("languages", lg, x0, y, colW, row2H);
  place("node conditions", nc, x1, y, colW, row2H);
  y = cable("egress", y + row2H, "egress");

  const ig = ingress(ctx);
  place("ingress", ig, x0, y, cw);
  y += ig.h;

  checkWires(wires, boxes);
  const height = Math.ceil(y + L.padBottom);
  const fonts = await fontFaceCss(usedGlyphs());

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${L.width}" height="${height}" viewBox="0 0 ${L.width} ${height}" role="img" aria-labelledby="title">`,
    `<title id="title">${escapeXml(alt)}</title>`,
    `<style>${fonts}\n${CSS}\n${css.join("\n")}</style>`,
    `<defs>`,
    `<pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="9" cy="9" r="1" fill="${C.dot}"/></pattern>`,
    `<filter id="glow22" x="-10%" y="-20%" width="120%" height="140%"><feGaussianBlur stdDeviation="9"/></filter>`,
    `<filter id="glow4" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="2.5"/></filter>`,
    `<linearGradient id="scan-grad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.link}" stop-opacity="0"/><stop offset=".5" stop-color="${C.link}" stop-opacity=".10"/><stop offset="1" stop-color="${C.link}" stop-opacity="0"/></linearGradient>`,
    `</defs>`,
    `<rect width="${L.width}" height="${height}" rx="8" fill="${C.page}"/>`,
    `<rect width="${L.width}" height="${height}" rx="8" fill="url(#dots)"/>`,
    body.join("\n"),
    `</svg>`,
  ].join("\n");
  return { svg, height, wires, boxes };
}

function escapeXml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
