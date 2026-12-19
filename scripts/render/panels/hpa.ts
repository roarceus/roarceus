// hpa/contributions: the last 30 days as a line that draws itself, with a sweep and a ping on today.
// A contributions-per-day scale on the left; day-of-month labels under the first and last day, with
// the ones between spread as evenly as the days allow.
import type { Panel, RenderContext } from "../context.ts";
import { C } from "../theme.ts";
import { baseline, measure, r, text } from "../text.ts";
import { content, frame, frameHeight, tab } from "../shapes.ts";

const CHART_H = 112;
const AXIS_GAP = 8; // tick labels → chart
const RIGHT_ROOM = 8; // so the last day label can centre under today
const LABEL_EVERY = 5; // about one day label per 5 days

/**
 * Round tick values for the y scale: a step of 1, 2, 2.5 or 5 × 10^n (never below 1, these are
 * counts) so about four intervals cover `max`. max 87 → 0, 25, 50, 75, 100.
 */
export function yTicks(max: number): number[] {
  const rough = max / 4;
  const mag = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= rough)!);
  const top = Math.max(step, Math.ceil(max / step) * step);
  return Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
}

/** Indices of the labelled days: always the first and the last, the rest spread evenly between. */
export function dayLabelIndices(days: number, every = LABEL_EVERY): number[] {
  const last = days - 1;
  const gaps = Math.max(1, Math.round(last / every));
  return [...new Set(Array.from({ length: gaps + 1 }, (_, k) => Math.round((k * last) / gaps)))];
}

export function hpa(ctx: RenderContext): Panel {
  const contentH = CHART_H + 6 + 14 + 6 + 14;
  return {
    h: frameHeight(contentH),
    render(x, y, w, h) {
      const box = { x, y, w, h };
      const c = content(box);
      const mono10 = { family: "mono" as const, size: 10 };
      const mono11 = { family: "mono" as const, size: 11 };
      const { days } = ctx.stats.hpa;
      const out: string[] = [frame(box), tab(box, "hpa/contributions")];

      const ticks = yTicks(ctx.stats.hpa.max);
      const top = ticks.at(-1)!;
      const labelW = Math.max(...ticks.map((t) => measure(String(t), mono10)));
      const ox = c.x + labelW + AXIS_GAP;
      const oy = c.y;
      const cw = c.x + c.w - RIGHT_ROOM - ox;
      const step = cw / (days.length - 1);
      const yOf = (n: number) => oy + CHART_H - (n / top) * CHART_H;
      const labelled = dayLabelIndices(days.length);

      // Grid: a line per y tick, and per labelled day.
      const grid: string[] = [];
      for (const t of ticks) grid.push(`M${r(ox)} ${r(yOf(t))}H${r(ox + cw)}`);
      for (const i of labelled) grid.push(`M${r(ox + i * step)} ${r(oy)}V${r(oy + CHART_H)}`);
      out.push(`<path d="${grid.join("")}" stroke="${C.floor}" stroke-width="1" fill="none"/>`);
      for (const t of ticks) out.push(text(String(t), { ...mono10, x: ox - AXIS_GAP + 2, y: yOf(t) + 3.5, fill: C.muted, anchor: "end" }));

      const pts = days.map((d, i) => [ox + i * step, yOf(d.count)] as const);
      const line = pts.map(([px, py]) => `${r(px)},${r(py)}`).join(" ");
      out.push(`<polygon class="fadein-late" points="${line} ${r(ox + cw)},${r(oy + CHART_H)} ${r(ox)},${r(oy + CHART_H)}" fill="${C.ember}" fill-opacity="0.14"/>`);
      out.push(`<polyline class="draw" pathLength="1" points="${line}" fill="none" stroke="${C.link}" stroke-width="1.75" stroke-linejoin="round"/>`);
      out.push(
        `<rect class="pkt" x="${r(ox)}" y="${r(oy)}" width="2" height="${CHART_H}" fill="${C.ember}" fill-opacity="0.5">` +
          `<animate attributeName="x" values="${r(ox)};${r(ox + cw)}" dur="3.2s" begin="2.6s" repeatCount="indefinite"/></rect>`,
      );
      const [tx, ty] = pts.at(-1)!;
      out.push(`<circle cx="${r(tx)}" cy="${r(ty)}" r="3.5" fill="${C.ember}"/>`);
      out.push(`<circle class="ping" cx="${r(tx)}" cy="${r(ty)}" r="3.5" fill="none" stroke="${C.ember}" stroke-width="1.5"/>`);

      // Day ticks under the chart (longer where labelled) and day-of-month numbers; today brighter.
      const ticksPath: string[] = [];
      const labelY = baseline(oy + CHART_H + 6, 14, mono10);
      days.forEach((d, i) => {
        const px = ox + i * step;
        const isLabel = labelled.includes(i);
        ticksPath.push(`M${r(px)} ${r(oy + CHART_H)}v${isLabel ? 4 : 2}`);
        if (isLabel) {
          const today = i === days.length - 1;
          out.push(text(String(Number(d.date.slice(8, 10))), { ...mono10, x: px, y: labelY, fill: today ? C.text : C.muted, anchor: "middle" }));
        }
      });
      out.push(`<path d="${ticksPath.join("")}" stroke="${C.muted}" stroke-width="1" fill="none"/>`);

      out.push(text(ctx.stats.streakCaption, { ...mono11, x: c.x, y: baseline(oy + CHART_H + 6 + 14 + 6, 14, mono11), fill: C.muted }));
      return { svg: `<g aria-label="hpa/contributions">${out.join("")}</g>` };
    },
  };
}
