// metrics-server: the nine headline numbers, flickering on in sequence, with a faint scan line.
import type { Panel, RenderContext } from "../context.ts";
import { C } from "../theme.ts";
import { baseline, r, text } from "../text.ts";
import { content, frame, frameHeight, tab } from "../shapes.ts";

const COLS = 3;
const COL_GAP = 10;
const ROW_GAP = 14;
const CELL_H = 44; // 30 value + 14 label

export function metricsServer(ctx: RenderContext): Panel {
  const metrics = ctx.stats.metrics;
  const rows = Math.ceil(metrics.length / COLS);
  const contentH = 14 + 12 + rows * CELL_H + (rows - 1) * ROW_GAP;

  return {
    h: frameHeight(contentH),
    render(x, y, w, h) {
      const box = { x, y, w, h };
      const c = content(box);
      const mono11 = { family: "mono" as const, size: 11 };
      const value = { family: "inter" as const, size: 24, weight: 700 as const };
      const out: string[] = [frame(box), tab(box, "metrics-server")];

      out.push(`<circle class="scrape" cx="${r(c.x + 3.5)}" cy="${r(c.y + 7)}" r="3.5" fill="${C.ember}"/>`);
      out.push(text(`scraping nodes every ${ctx.refreshLabel}`, { ...mono11, x: c.x + 13, y: baseline(c.y, 14, mono11), fill: C.muted }));

      const colW = (c.w - (COLS - 1) * COL_GAP) / COLS;
      const gridTop = c.y + 14 + 12;
      metrics.forEach((m, i) => {
        const cx = c.x + (i % COLS) * (colW + COL_GAP);
        const cy = gridTop + Math.floor(i / COLS) * (CELL_H + ROW_GAP);
        out.push(text(m.value, { ...value, x: cx, y: baseline(cy, 30, value), fill: m.accent ? C.ember : C.text, cls: "tick", attrs: `style="animation-delay:${(0.4 + 0.12 * i).toFixed(2)}s"` }));
        out.push(text(m.label, { ...mono11, x: cx, y: baseline(cy + 30, 14, mono11), fill: C.muted }));
      });

      // Scan line sweeping the content area, clipped to it.
      const scanH = contentH;
      out.push(`<clipPath id="scan-clip"><rect x="${r(c.x)}" y="${r(c.y)}" width="${r(c.w)}" height="${r(scanH)}"/></clipPath>`);
      out.push(`<g clip-path="url(#scan-clip)" aria-hidden="true"><rect class="scan" x="${r(c.x)}" y="${r(c.y)}" width="${r(c.w)}" height="30" fill="url(#scan-grad)"/></g>`);
      const css = `@keyframes scan{0%{transform:translateY(-30px)}100%{transform:translateY(${r(scanH)}px)}}`;
      return { svg: `<g aria-label="metrics-server">${out.join("")}</g>`, css };
    },
  };
}
