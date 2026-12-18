// ingress/contact: each link drawn as a route with packets flowing to it, port LEDs blinking.
// Each route row becomes its own README slice wrapped in that route's link.
import type { Panel, RenderContext } from "../context.ts";
import { C } from "../theme.ts";
import { baseline, measure, r, text } from "../text.ts";
import { content, frame, frameHeight, packet, tab } from "../shapes.ts";
import { formatThousands } from "../../compute/format.ts";

export const INGRESS_ROW_H = 18;
export const INGRESS_ROW_GAP = 6;
const ROW_H = INGRESS_ROW_H;
const ROW_GAP = INGRESS_ROW_GAP;
const LEDS = 8;
const SERVED_H = 16; // the "requests served" line

export function ingress(ctx: RenderContext): Panel {
  const links = ctx.config.links;
  const contentH = links.length * ROW_H + (links.length - 1) * ROW_GAP;
  return {
    h: frameHeight(contentH),
    render(x, y, w, h) {
      const box = { x, y, w, h };
      const c = content(box);
      const mono13 = { family: "mono" as const, size: 13 };
      const out: string[] = [frame(box), tab(box, "ingress/contact")];
      links.forEach((l, i) => {
        const ry = c.y + i * (ROW_H + ROW_GAP);
        const base = baseline(ry, ROW_H, mono13);
        const ay = ry + ROW_H / 2;
        const ax = c.x + 120;
        const d = `M${r(ax)},${r(ay)} H${r(ax + 20)}`;
        out.push(text(`/${l.route}`, { ...mono13, x: c.x, y: base, fill: C.muted }));
        out.push(
          `<g aria-hidden="true">` +
            `<line x1="${r(ax)}" y1="${r(ay)}" x2="${r(ax + 20)}" y2="${r(ay)}" stroke="${C.cable}" stroke-width="1.5"/>` +
            `<line class="flow" x1="${r(ax)}" y1="${r(ay)}" x2="${r(ax + 20)}" y2="${r(ay)}" stroke="${C.ember}" stroke-width="1.5" stroke-dasharray="2 6"/>` +
            `<path d="M${r(ax + 18)} ${r(ay - 4)} L${r(ax + 24)} ${r(ay)} L${r(ax + 18)} ${r(ay + 4)}" fill="none" stroke="${C.cable}" stroke-width="1.5"/>` +
            packet(d, 1.2, -0.3 * i, 1.8) +
            `</g>`,
        );
        out.push(text(l.label, { ...mono13, x: c.x + 150, y: base, fill: C.link }));
      });
      // Bottom-right column, as in the reference: port LEDs, 8 px gap, then "requests served: N"
      // (12 px mono on a 16 px line), the column aligned to the bottom of the route rows.
      const mono12 = { family: "mono" as const, size: 12 };
      const ledsW = LEDS * 10 + (LEDS - 1) * 4;
      const ly = c.y + contentH - SERVED_H - 8 - 6;
      for (let i = 0; i < LEDS; i++) {
        out.push(`<rect class="led" style="animation-delay:${(0.43 * i).toFixed(2)}s" x="${r(c.x + c.w - ledsW + i * 14)}" y="${r(ly)}" width="10" height="6" rx="1" fill="${C.green}"/>`);
      }
      if (ctx.views !== undefined) {
        const served = `requests served: ${formatThousands(ctx.views)}`;
        out.push(text(served, { ...mono12, x: c.x + c.w - measure(served, mono12), y: baseline(c.y + contentH - SERVED_H, SERVED_H, mono12), fill: C.muted }));
      }
      return { svg: `<g aria-label="ingress/contact">${out.join("")}</g>` };
    },
  };
}
