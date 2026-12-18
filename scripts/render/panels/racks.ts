// Worker nodes drawn as 3D server racks, 3 per row in config order, fed by cables from the control plane.
import type { Rack } from "../../config.ts";
import { C } from "../theme.ts";
import { baseline, ellipsize, measure, r, text } from "../text.ts";
import { cable, packet } from "../shapes.ts";

const COLS = 3;
const SIDE = 16; // rack side-face depth
const RISE = 10; // rack top-face rise
const GAP = 24; // between a rack's side face and the next rack... minus SIDE: pitch = W + SIDE + 8
const HEAD = 42; // title area above the pods
const POD_PITCH = 30;
const POD_H = 24;
const TRUNK_Y = 12; // horizontal trunk under the control plane
const ROW_GAP = 50; // from a row's floor to the next row's tallest box top
const POD_LABEL = 10.5;
const POD_LABEL_MIN = 9.5;

export interface RacksResult {
  svg: string;
  h: number; // block height, to the bottom of the SVG area (as the reference's 424)
  trunkX: number; // absolute x where the cable from the control plane arrives
  endpoints: Array<{ x: number; y: number; rack: string }>; // absolute cable ends on rack tops
}

interface Placed {
  rack: Rack;
  row: number;
  col: number;
  x: number;
  top: number; // box top (local)
  h: number;
  index: number;
}

/**
 * @param x,y   top-left of the racks block (absolute)
 * @param w     content width; the racks use w - 8 so their side faces stay inside the padding
 * @param dropFromY absolute y of the control plane's bottom edge, where every cable starts
 */
export function racks(list: Rack[], x: number, y: number, w: number, dropFromY: number): RacksResult {
  const width = w - 8;
  const rackW = (width - SIDE - (COLS - 1) * GAP) / COLS;
  const pitch = rackW + SIDE + (GAP - SIDE);
  const midX = w / 2;
  const heightOf = (pods: number) => HEAD + POD_PITCH * Math.ceil(pods / 2);

  // Rows and their floors.
  const placed: Placed[] = [];
  const rows: Placed[][] = [];
  list.forEach((rack, i) => {
    const row = Math.floor(i / COLS);
    (rows[row] ??= []).push({ rack, row, col: i % COLS, x: (i % COLS) * pitch, top: 0, h: heightOf(rack.pods.length), index: i });
  });
  let rowTop = TRUNK_Y + 18 + RISE; // tallest box of row 0 starts at 40, as in the reference
  const floors: number[] = [];
  for (const row of rows) {
    const maxH = Math.max(...row.map((p) => p.h));
    const floor = rowTop + maxH;
    for (const p of row) {
      p.top = floor - p.h;
      placed.push(p);
    }
    floors.push(floor);
    rowTop = floor + ROW_GAP;
  }
  const lastFloor = floors.at(-1) ?? 0;
  const blockH = lastFloor + RISE;

  // Cables, drawn first so racks sit on top of the ones threaded behind them.
  const drop = dropFromY - y; // negative: starts above the block
  const paths: string[] = [];
  const endpoints: RacksResult["endpoints"] = [];
  for (const p of placed) {
    const cx = p.x + rackW / 2;
    const endY = p.top - RISE / 2;
    let d: string;
    if (p.row === 0) {
      d = `M${r(midX)},${r(drop)} V${TRUNK_Y} H${r(cx)} V${r(endY)}`;
    } else {
      // Thread down the channel just right of a front-row rack, then across to the target.
      const ch = Math.max(0, p.col - 1);
      const chX = ch * pitch + rackW + 12;
      const across = p.top - RISE - 9;
      d = `M${r(midX)},${r(drop)} V${TRUNK_Y} H${r(chX)} V${r(across)} H${r(cx)} V${r(endY)}`;
    }
    paths.push(d);
    endpoints.push({ x: x + cx, y: y + endY, rack: p.rack.name });
  }
  const out: string[] = [];
  paths.forEach((d) => out.push(cable(d)));
  paths.forEach((d, i) => {
    const begin = -(((i % 3) * 0.9 + 0.1 + Math.floor(i / 3) * 0.1));
    out.push(packet(d, 2.6 + 0.35 * i, begin));
  });

  // Racks, row by row, with a floor line under each row.
  rows.forEach((row, ri) => {
    for (const p of row) out.push(rackSvg(p, rackW));
    const fy = floors[ri]! + 0.5;
    out.push(`<line x1="0" y1="${r(fy)}" x2="${r(width)}" y2="${r(fy)}" stroke="${C.floor}" stroke-width="6"/>`);
  });

  return {
    svg: `<g transform="translate(${r(x)},${r(y)})" role="img" aria-label="${list.length} worker nodes drawn as server racks">${out.join("")}</g>`,
    h: blockH,
    trunkX: x + midX,
    endpoints,
  };
}

function rackSvg(p: Placed, w: number): string {
  const { x, top: y, h } = p;
  const mono12 = { family: "mono" as const, size: 12 };
  const mono11 = { family: "mono" as const, size: 11 };
  const out: string[] = [];
  const pts = (a: number[][]) => a.map(([px, py]) => `${r(px!)},${r(py!)}`).join(" ");
  out.push(`<polygon points="${pts([[x, y], [x + SIDE, y - RISE], [x + w + SIDE, y - RISE], [x + w, y]])}" fill="${C.top}" stroke="${C.border}"/>`);
  out.push(`<polygon points="${pts([[x + w, y], [x + w + SIDE, y - RISE], [x + w + SIDE, y + h - RISE], [x + w, y + h]])}" fill="${C.side}" stroke="${C.border}"/>`);
  out.push(`<rect x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${h}" fill="${C.face}" stroke="${C.border}"/>`);
  for (const v of [12, 20, 28]) {
    out.push(`<line x1="${r(x + w + 4)}" y1="${r(y + v)}" x2="${r(x + w + 12)}" y2="${r(y + v - 5)}" stroke="${C.border}"/>`);
  }
  // Ember strip with a scanner segment sweeping it.
  const sx = x + 10;
  const sw = w - 20;
  const dur = (4.0 + 0.7 * p.col).toFixed(1);
  out.push(`<rect x="${r(sx)}" y="${r(y + h - 5)}" width="${r(sw)}" height="2" fill="${C.ember}" fill-opacity="0.35"/>`);
  out.push(
    `<rect class="pkt" x="${r(sx)}" y="${r(y + h - 5)}" width="28" height="2" fill="${C.ember}">` +
      `<animate attributeName="x" values="${r(sx)};${r(sx + sw - 28)};${r(sx)}" dur="${dur}s" repeatCount="indefinite"/></rect>`,
  );
  out.push(text(`node/${p.rack.name}`, { ...mono12, x: x + 10, y: y + 21, fill: C.text }));
  out.push(text("Ready", { ...mono11, x: x + w - 10, y: y + 21, fill: C.green, anchor: "end" }));

  const podW = (w - 20 - 8) / 2;
  const labelMax = podW - 17 - 5;
  p.rack.pods.forEach((pod, i) => {
    const px = x + 10 + (i % 2) * (podW + 8);
    const py = y + 34 + Math.floor(i / 2) * POD_PITCH;
    const delay = (((p.index * 7 + i * 3) * 0.37) % 3.7).toFixed(2);
    // Shrink long labels down to 9.5 px, then ellipsize.
    let size = POD_LABEL;
    while (size > POD_LABEL_MIN && measure(pod, { family: "mono", size }) > labelMax) size = Math.max(POD_LABEL_MIN, size - 0.25);
    const label = ellipsize(pod, labelMax, { family: "mono", size });
    out.push(`<rect x="${r(px)}" y="${r(py)}" width="${r(podW)}" height="${POD_H}" rx="3" fill="${C.pod}" stroke="${C.border}"/>`);
    out.push(`<circle class="led" style="animation-delay:${delay}s" cx="${r(px + 10)}" cy="${r(py + 12)}" r="3" fill="${C.green}"/>`);
    out.push(text(label, { family: "mono", size, x: px + 17, y: baseline(py, POD_H, { family: "mono", size }), fill: C.text }));
  });
  return `<g aria-label="node/${p.rack.name}">${out.join("")}</g>`;
}
