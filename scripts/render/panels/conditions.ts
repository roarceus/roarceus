// node conditions: earned trophies as status LEDs, lit top to bottom on load; SECRET and S-tier glow.
import type { Panel, RenderContext } from "../context.ts";
import type { Rank } from "../../compute/trophies.ts";
import { C } from "../theme.ts";
import { baseline, ellipsize, r, text } from "../text.ts";
import { content, frame, frameHeight, tab } from "../shapes.ts";

const ROW_H = 16;
const ROW_GAP = 5;
const COL_RANK = 18;
const COL_ID = 18 + 58;
const COL_TITLE = 18 + 58 + 104;

export function ledColor(rank: Rank): string {
  if (rank === "SECRET") return C.purple;
  if (rank === "S" || rank === "SS" || rank === "SSS") return C.ember;
  if (rank === "A" || rank === "AA" || rank === "AAA") return C.green;
  if (rank === "B") return C.amber;
  return C.muted;
}

const glows = (rank: Rank) => rank === "SECRET" || rank === "S" || rank === "SS" || rank === "SSS";

export function conditions(ctx: RenderContext): Panel {
  const trophies = ctx.stats.trophies;
  const n = Math.max(1, trophies.length);
  const contentH = n * ROW_H + (n - 1) * ROW_GAP;
  return {
    h: frameHeight(contentH),
    render(x, y, w, h) {
      const box = { x, y, w, h };
      const c = content(box);
      const mono12 = { family: "mono" as const, size: 12 };
      const out: string[] = [frame(box), tab(box, "node conditions")];
      trophies.forEach((t, i) => {
        const ry = c.y + i * (ROW_H + ROW_GAP);
        const base = baseline(ry, ROW_H, mono12);
        const color = ledColor(t.rank);
        const cx = c.x + 4;
        const cy = ry + ROW_H / 2;
        if (glows(t.rank)) {
          out.push(`<circle class="halo" style="animation-delay:${(1.6 + 0.2 * i).toFixed(2)}s" cx="${r(cx)}" cy="${r(cy)}" r="6" fill="${color}" fill-opacity="0.6" filter="url(#glow4)"/>`);
        }
        out.push(`<circle class="post" style="animation-delay:${(0.2 + 0.12 * i).toFixed(2)}s" cx="${r(cx)}" cy="${r(cy)}" r="4" fill="${color}"/>`);
        out.push(text(t.rank, { ...mono12, weight: 700, x: c.x + COL_RANK, y: base, fill: color }));
        out.push(text(t.id.toLowerCase(), { ...mono12, x: c.x + COL_ID, y: base, fill: C.muted }));
        out.push(text(ellipsize(t.title, c.w - COL_TITLE, mono12), { ...mono12, x: c.x + COL_TITLE, y: base, fill: C.text }));
      });
      return { svg: `<g aria-label="node conditions">${out.join("")}</g>` };
    },
  };
}
