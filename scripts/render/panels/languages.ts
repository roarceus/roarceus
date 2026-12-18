// kubectl top languages: bars grow from zero, staggered; tip heads blink.
import type { Panel, RenderContext } from "../context.ts";
import { C } from "../theme.ts";
import { baseline, ellipsize, r, text } from "../text.ts";
import { content, frame, frameHeight, tab } from "../shapes.ts";

const NAME_W = 92;
const PCT_W = 54;
const GAP = 8;
const ROW_H = 16;
const ROW_GAP = 7;

export function languages(ctx: RenderContext): Panel {
  const langs = ctx.stats.languages;
  const n = Math.max(1, langs.length);
  const contentH = n * ROW_H + (n - 1) * ROW_GAP;
  return {
    h: frameHeight(contentH),
    render(x, y, w, h) {
      const box = { x, y, w, h };
      const c = content(box);
      const mono12 = { family: "mono" as const, size: 12 };
      const out: string[] = [frame(box), tab(box, "kubectl top languages")];
      const trackX = c.x + NAME_W + GAP;
      const trackW = c.w - NAME_W - PCT_W - 2 * GAP;
      langs.forEach((l, i) => {
        const ry = c.y + i * (ROW_H + ROW_GAP);
        const base = baseline(ry, ROW_H, mono12);
        const by = ry + ROW_H / 2 - 3;
        const fillW = Math.max(2, l.ofMax * trackW);
        out.push(text(ellipsize(l.name.toLowerCase(), NAME_W, mono12), { ...mono12, x: c.x, y: base, fill: C.text }));
        out.push(`<rect x="${r(trackX)}" y="${r(by)}" width="${r(trackW)}" height="6" rx="3" fill="${C.pod}"/>`);
        out.push(
          `<g class="grow" style="animation-delay:${(0.3 + 0.08 * i).toFixed(2)}s">` +
            `<rect x="${r(trackX)}" y="${r(by)}" width="${r(fillW)}" height="6" rx="3" fill="${C.bars}"/>` +
            `<rect class="head" style="animation-delay:${(0.31 * i).toFixed(2)}s" x="${r(trackX + fillW - 2)}" y="${r(by - 2)}" width="3" height="10" rx="1.5" fill="${C.barHead}"/>` +
            `</g>`,
        );
        out.push(text(`${l.percent.toFixed(1)}%`, { ...mono12, x: c.x + c.w, y: base, fill: C.muted, anchor: "end" }));
      });
      return { svg: `<g aria-label="top languages">${out.join("")}</g>` };
    },
  };
}
