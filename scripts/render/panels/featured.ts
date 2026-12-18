// namespace: featured — the featured project as a deployment whose replicas roll out on load.
import type { Panel, RenderContext } from "../context.ts";
import { C } from "../theme.ts";
import { baseline, esc, measure, r, text, wrap } from "../text.ts";
import { content, frame, frameHeight, tab } from "../shapes.ts";

const LOGO = 72;
const REPLICAS = 3;
const ROLLOUT_AT = [2.2, 3.1, 4.0];
const PILL_H = 30;
const PILL_GAP = 8;
const STATUS_W = 128;

export function featured(ctx: RenderContext, w: number): Panel {
  const f = ctx.config.featured;
  const mono12 = { family: "mono" as const, size: 12 };
  const name = { family: "inter" as const, size: 20, weight: 600 as const };
  const body = { family: "inter" as const, size: 15 };
  const innerW = content({ x: 0, y: 0, w, h: 0 }).w;
  const textW = innerW - LOGO - 16;
  const desc = wrap(f.description, textW, body);

  // Replica pills flow left to right and wrap, like the reference's flex row.
  const replicas = Array.from({ length: REPLICAS }, (_, i) => `${f.deployment}-${i}`);
  const pills: Array<{ label: string; x: number; row: number; w: number }> = [];
  let px = 0;
  let row = 0;
  for (const label of replicas) {
    const pw = 1 + 10 + 8 + 8 + measure(label, mono12) + 8 + STATUS_W + 10 + 1;
    if (px > 0 && px + pw > textW) {
      row++;
      px = 0;
    }
    pills.push({ label, x: px, row, w: pw });
    px += pw + PILL_GAP;
  }
  const pillRows = row + 1;
  const textH = 16 + 6 + 26 + 6 + desc.length * 21 + 6 + 4 + pillRows * PILL_H + (pillRows - 1) * PILL_GAP;
  const contentH = Math.max(LOGO, textH);

  return {
    h: frameHeight(contentH),
    render(x, y, w, h) {
      const box = { x, y, w, h };
      const c = content(box);
      const out: string[] = [frame(box, { dashed: true }), tab(box, "namespace: featured")];

      const ly = c.y + (contentH - LOGO) / 2;
      out.push(`<clipPath id="logo-clip"><rect x="${r(c.x)}" y="${r(ly)}" width="${LOGO}" height="${LOGO}" rx="10"/></clipPath>`);
      out.push(`<rect x="${r(c.x)}" y="${r(ly)}" width="${LOGO}" height="${LOGO}" rx="10" fill="${C.pod}"/>`);
      out.push(`<image clip-path="url(#logo-clip)" x="${r(c.x)}" y="${r(ly)}" width="${LOGO}" height="${LOGO}" preserveAspectRatio="xMidYMid meet" href="${esc(ctx.images.logo)}"/>`);

      const tx = c.x + LOGO + 16;
      let ty = c.y + (contentH - textH) / 2;
      out.push(text([{ t: `deployment.apps/${f.deployment} ` }, { t: "rolled out", fill: C.green }], { ...mono12, x: tx, y: baseline(ty, 16, mono12), fill: C.muted }));
      ty += 16 + 6;
      out.push(text(f.name, { ...name, x: tx, y: baseline(ty, 26, name), fill: C.link }));
      ty += 26 + 6;
      desc.forEach((line, i) => out.push(text(line, { ...body, x: tx, y: baseline(ty + i * 21, 21, body), fill: C.text })));
      ty += desc.length * 21 + 6 + 4;

      pills.forEach((p, i) => {
        const ppx = tx + p.x;
        const ppy = ty + p.row * (PILL_H + PILL_GAP);
        const delay = `${ROLLOUT_AT[i] ?? ROLLOUT_AT.at(-1)! + 0.9 * (i - 2)}s`;
        const mid = ppy + PILL_H / 2;
        const nameX = ppx + 1 + 10 + 8 + 8;
        const statusX = nameX + measure(p.label, mono12) + 8;
        const base = baseline(ppy + 7, 16, mono12);
        out.push(`<rect x="${r(ppx + 0.5)}" y="${r(ppy + 0.5)}" width="${r(p.w - 1)}" height="${PILL_H - 1}" rx="${(PILL_H - 1) / 2}" fill="${C.pod}" stroke="${C.border}"/>`);
        out.push(`<circle class="rollout" style="animation-delay:${delay}" cx="${r(ppx + 11 + 4)}" cy="${r(mid)}" r="4" fill="${C.green}"/>`);
        out.push(text(p.label, { ...mono12, x: nameX, y: base, fill: C.text }));
        out.push(text("Running", { ...mono12, x: statusX, y: base, fill: C.green, cls: "st-run", attrs: `style="animation-delay:${delay}"` }));
        out.push(text("ContainerCreating", { ...mono12, x: statusX, y: base, fill: C.amber, cls: "st-create", attrs: `style="animation-delay:${delay}"` }));
      });
      return { svg: `<g aria-label="featured: ${esc(f.name)}">${out.join("")}</g>` };
    },
  };
}
