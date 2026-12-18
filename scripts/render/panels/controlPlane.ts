// control-plane: configmap/about lines on the left, live coding GIF on the right, ember heartbeat border.
import type { Panel, RenderContext } from "../context.ts";
import { C } from "../theme.ts";
import { baseline, esc, measure, r, text, wrap } from "../text.ts";
import { content, frame, frameHeight, tab } from "../shapes.ts";

const GIF_W = 250;
const GIF_H = 180;
const COL_GAP = 20;
const LINE_H = 21;
const ITEM_GAP = 8;

export function controlPlane(ctx: RenderContext, w: number): Panel {
  const inter15 = { family: "inter" as const, size: 15 };
  const mono12 = { family: "mono" as const, size: 12 };
  const bullet = "›";
  const bulletW = measure(bullet, inter15) + 8;
  const innerW = content({ x: 0, y: 0, w, h: 0 }).w;
  const leftW = innerW - GIF_W - COL_GAP;
  const items = ctx.config.about.map((line) => wrap(line, leftW - bulletW, inter15));
  const linesH = items.reduce((s, it) => s + it.length * LINE_H, 0) + (items.length - 1) * ITEM_GAP;
  const leftH = 16 + 8 + linesH;
  const rightH = 16 + 6 + GIF_H;

  return {
    h: frameHeight(Math.max(leftH, rightH)),
    render(x, y, w, h) {
      const box = { x, y, w, h };
      const c = content(box);
      const out: string[] = [];

      // Heartbeat glow: a blurred ember plate behind the panel, pulsing.
      out.push(`<rect class="cpglow" x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" fill="${C.ember}" fill-opacity=".22" filter="url(#glow22)"/>`);
      out.push(frame(box, { border: C.ember }));
      out.push(tab(box, "control-plane", "ember"));

      out.push(text("configmap/about", { ...mono12, x: c.x, y: baseline(c.y, 16, mono12), fill: C.muted }));
      let ly = c.y + 16 + 8;
      for (const lines of items) {
        out.push(text(bullet, { ...inter15, x: c.x, y: baseline(ly, LINE_H, inter15), fill: C.ember }));
        lines.forEach((line, i) => {
          out.push(text(line, { ...inter15, x: c.x + bulletW, y: baseline(ly + i * LINE_H, LINE_H, inter15), fill: C.text }));
        });
        ly += lines.length * LINE_H + ITEM_GAP;
      }

      const gx = c.x + c.w - GIF_W;
      out.push(`<circle class="rec" cx="${r(gx + 3.5)}" cy="${r(c.y + 8)}" r="3.5" fill="${C.rec}"/>`);
      out.push(text("kube-scheduler: live", { ...mono12, x: gx + 13, y: baseline(c.y, 16, mono12), fill: C.muted }));
      const gy = c.y + 16 + 6;
      out.push(`<clipPath id="gif-clip"><rect x="${r(gx)}" y="${r(gy)}" width="${GIF_W}" height="${GIF_H}" rx="6"/></clipPath>`);
      out.push(`<rect x="${r(gx)}" y="${r(gy)}" width="${GIF_W}" height="${GIF_H}" rx="6" fill="${C.pod}"/>`);
      out.push(`<image clip-path="url(#gif-clip)" x="${r(gx)}" y="${r(gy)}" width="${GIF_W}" height="${GIF_H}" preserveAspectRatio="xMidYMid slice" href="${esc(ctx.images.coding)}"/>`);
      return { svg: `<g aria-label="control-plane">${out.join("")}</g>` };
    },
  };
}
