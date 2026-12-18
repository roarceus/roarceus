// hpa/contributions: the last 30 days as a line that draws itself, with a sweep and a ping on today.
import type { Panel, RenderContext } from "../context.ts";
import { C } from "../theme.ts";
import { baseline, measure, r, text } from "../text.ts";
import { content, frame, frameHeight, tab } from "../shapes.ts";
import { shortDate } from "../../compute/format.ts";

const CHART_W = 320;
const CHART_H = 112;

export function hpa(ctx: RenderContext): Panel {
  const contentH = CHART_H + 6 + 14 + 6 + 14;
  return {
    h: frameHeight(contentH),
    render(x, y, w, h) {
      const box = { x, y, w, h };
      const c = content(box);
      const mono11 = { family: "mono" as const, size: 11 };
      const { days, max } = ctx.stats.hpa;
      const out: string[] = [frame(box), tab(box, "hpa/contributions")];
      const ox = c.x;
      const oy = c.y;

      const grid: string[] = [];
      for (let gx = 0; gx <= CHART_W; gx += 40) grid.push(`M${r(ox + gx)} ${r(oy)}V${r(oy + CHART_H)}`);
      for (let gy = 0; gy <= CHART_H; gy += 28) grid.push(`M${r(ox)} ${r(oy + gy)}H${r(ox + CHART_W)}`);
      out.push(`<path d="${grid.join("")}" stroke="${C.floor}" stroke-width="1" fill="none"/>`);

      const step = CHART_W / (days.length - 1);
      const pts = days.map((d, i) => [ox + i * step, oy + 110 - (d.count / max) * 100] as const);
      const line = pts.map(([px, py]) => `${r(px)},${r(py)}`).join(" ");
      out.push(`<polygon class="fadein-late" points="${line} ${r(ox + CHART_W)},${r(oy + CHART_H)} ${r(ox)},${r(oy + CHART_H)}" fill="${C.ember}" fill-opacity="0.14"/>`);
      out.push(`<polyline class="draw" pathLength="1" points="${line}" fill="none" stroke="${C.link}" stroke-width="1.75" stroke-linejoin="round"/>`);
      out.push(
        `<rect class="pkt" x="${r(ox)}" y="${r(oy)}" width="2" height="${CHART_H}" fill="${C.ember}" fill-opacity="0.5">` +
          `<animate attributeName="x" values="${r(ox)};${r(ox + CHART_W)}" dur="3.2s" begin="2.6s" repeatCount="indefinite"/></rect>`,
      );
      const [tx, ty] = pts.at(-1)!;
      out.push(`<circle cx="${r(tx)}" cy="${r(ty)}" r="3.5" fill="${C.ember}"/>`);
      out.push(`<circle class="ping" cx="${r(tx)}" cy="${r(ty)}" r="3.5" fill="none" stroke="${C.ember}" stroke-width="1.5"/>`);

      // Axis captions, spread like the reference's space-between row.
      const capY = baseline(oy + CHART_H + 6, 14, mono11);
      const left = shortDate(days[0]!.date);
      const mid = "scaled with demand";
      const right = "today";
      const wl = measure(left, mono11);
      const wm = measure(mid, mono11);
      const wr = measure(right, mono11);
      const midX = c.x + wl + (c.w - wl - wm - wr) / 2;
      out.push(text(left, { ...mono11, x: c.x, y: capY, fill: C.muted }));
      out.push(text(mid, { ...mono11, x: midX, y: capY, fill: C.muted }));
      out.push(text(right, { ...mono11, x: c.x + c.w, y: capY, fill: C.muted, anchor: "end" }));
      out.push(text(ctx.stats.streakCaption, { ...mono11, x: c.x, y: baseline(oy + CHART_H + 6 + 14 + 6, 14, mono11), fill: C.muted }));
      return { svg: `<g aria-label="hpa/contributions">${out.join("")}</g>` };
    },
  };
}
