// control-plane: configmap/about on the left (headline, status, label rows), live coding GIF on the right,
// ember heartbeat border. The control-plane slice of the README links to the first about row with a url.
import type { AboutRow, Config } from "../../config.ts";
import type { Panel, RenderContext } from "../context.ts";
import { C } from "../theme.ts";
import { baseline, esc, measure, r, text, wrap, type Style } from "../text.ts";
import { content, frame, frameHeight, tab } from "../shapes.ts";

export const GIF_SIZE = 220; // square: the source GIF is square
const COL_GAP = 20;
const CAP_H = 16; // "configmap/about" caption line
const HEAD = { family: "inter", size: 21, weight: 600 } as const satisfies Style;
const HEAD_LH = 28;
const STATUS = { family: "inter", size: 14 } as const satisfies Style;
const STATUS_LH = 20;
const LABEL = { family: "mono", size: 12 } as const satisfies Style;
const LABEL_W = 96; // label column
const VALUE = { family: "inter", size: 16 } as const satisfies Style;
const NOTE = { family: "inter", size: 14 } as const satisfies Style;
const TAG = { family: "mono", size: 12.5 } as const satisfies Style;
const TAG_H = 26;
const TAG_PAD = 9;
const TAG_GAP = 8;
const ROW_GAP = 14;

/** The first about row with a url: the control-plane slice links there. */
export function aboutLink(config: Config): { text: string; href: string } | undefined {
  for (const row of config.about.rows) if ("text" in row && row.url) return { text: row.text, href: row.url };
  return undefined;
}

/** One about row as plain text (for alt text). */
export function aboutRowPlain(row: AboutRow): string {
  if ("tags" in row) return `${row.label}: ${row.tags.join(", ")}`;
  return `${row.label}: ${row.text}${row.note ? `, ${row.note}` : ""}`;
}

/** Tags laid out left to right, wrapping to a new line when the next one would not fit. */
function layoutTags(tags: string[], maxW: number): Array<{ t: string; x: number; line: number; w: number }> {
  const out: Array<{ t: string; x: number; line: number; w: number }> = [];
  let x = 0;
  let line = 0;
  for (const t of tags) {
    const w = measure(t, TAG) + 2 * TAG_PAD;
    if (x > 0 && x + w > maxW) {
      x = 0;
      line++;
    }
    out.push({ t, x, line, w });
    x += w + TAG_GAP;
  }
  return out;
}

function rowHeight(row: AboutRow, valueW: number): number {
  if ("tags" in row) {
    const lines = Math.max(...layoutTags(row.tags, valueW).map((t) => t.line)) + 1;
    return lines * TAG_H + (lines - 1) * TAG_GAP;
  }
  return TAG_H;
}

/** How far the heartbeat glow spills around the panel. */
export const GLOW_SPILL = 24;

/**
 * Heartbeat glow: a blurred ember plate behind the panel, pulsing. Drawn as its own piece so the
 * slices next to the control plane get the glow without also embedding the panel's GIF.
 */
export function controlPlaneGlow(x: number, y: number, w: number, h: number): string {
  return `<rect class="cpglow" x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" fill="${C.ember}" fill-opacity=".22" filter="url(#glow22)"/>`;
}

export function controlPlane(ctx: RenderContext, w: number): Panel {
  const about = ctx.config.about;
  const innerW = content({ x: 0, y: 0, w, h: 0 }).w;
  const leftW = innerW - GIF_SIZE - COL_GAP;
  const valueW = leftW - LABEL_W;
  const headLines = wrap(about.headline, leftW, HEAD);
  const rowHs = about.rows.map((row) => rowHeight(row, valueW));
  const statusH = about.status ? 4 + STATUS_LH : 0;
  const leftH = CAP_H + 8 + headLines.length * HEAD_LH + statusH + 16 + rowHs.reduce((a, b) => a + b, 0) + (rowHs.length - 1) * ROW_GAP;
  const rightH = CAP_H + 6 + GIF_SIZE;

  return {
    h: frameHeight(Math.max(leftH, rightH)),
    render(x, y, w, h) {
      const box = { x, y, w, h };
      const c = content(box);
      const out: string[] = [];

      out.push(frame(box, { border: C.ember }));
      out.push(tab(box, "control-plane", "ember"));

      out.push(text("configmap/about", { ...LABEL, x: c.x, y: baseline(c.y, CAP_H, LABEL), fill: C.muted }));
      let ly = c.y + CAP_H + 8;
      for (const line of headLines) {
        out.push(text(line, { ...HEAD, x: c.x, y: baseline(ly, HEAD_LH, HEAD), fill: C.text }));
        ly += HEAD_LH;
      }

      if (about.status) {
        ly += 4;
        const cy = ly + STATUS_LH / 2;
        out.push(`<circle cx="${r(c.x + 4)}" cy="${r(cy)}" r="6" fill="${C.green}" fill-opacity=".18"/>`);
        out.push(`<circle cx="${r(c.x + 4)}" cy="${r(cy)}" r="3.5" fill="${C.green}"/>`);
        const sep = about.status.indexOf(" · ");
        const spans = sep < 0 ? [{ t: about.status, fill: C.green }] : [{ t: about.status.slice(0, sep), fill: C.green }, { t: about.status.slice(sep) }];
        out.push(text(spans, { ...STATUS, x: c.x + 15, y: baseline(ly, STATUS_LH, STATUS), fill: C.muted }));
        ly += STATUS_LH;
      }
      ly += 16;

      const vx = c.x + LABEL_W;
      about.rows.forEach((row, i) => {
        out.push(text(row.label, { ...LABEL, x: c.x, y: baseline(ly, TAG_H, LABEL), fill: C.muted }));
        if ("tags" in row) {
          for (const t of layoutTags(row.tags, valueW)) {
            const ty = ly + t.line * (TAG_H + TAG_GAP);
            out.push(`<rect x="${r(vx + t.x + 0.5)}" y="${r(ty + 0.5)}" width="${r(t.w - 1)}" height="${TAG_H - 1}" rx="4" fill="${C.pod}" stroke="${C.border}"/>`);
            out.push(text(t.t, { ...TAG, x: vx + t.x + TAG_PAD, y: baseline(ty, TAG_H, TAG), fill: C.text }));
          }
        } else {
          out.push(text(row.text, { ...VALUE, x: vx, y: baseline(ly, TAG_H, VALUE), fill: row.url ? C.link : C.text }));
          if (row.note) {
            const nx = vx + measure(row.text, VALUE);
            out.push(text(` · ${row.note}`, { ...NOTE, x: nx, y: baseline(ly, TAG_H, VALUE), fill: C.muted }));
          }
        }
        ly += rowHs[i]! + ROW_GAP;
      });

      const gx = c.x + c.w - GIF_SIZE;
      out.push(`<circle class="rec" cx="${r(gx + 3.5)}" cy="${r(c.y + 8)}" r="3.5" fill="${C.rec}"/>`);
      out.push(text("kube-scheduler: live", { ...LABEL, x: gx + 13, y: baseline(c.y, CAP_H, LABEL), fill: C.muted }));
      const gy = c.y + CAP_H + 6;
      out.push(`<clipPath id="gif-clip"><rect x="${r(gx)}" y="${r(gy)}" width="${GIF_SIZE}" height="${GIF_SIZE}" rx="6"/></clipPath>`);
      out.push(`<image clip-path="url(#gif-clip)" x="${r(gx)}" y="${r(gy)}" width="${GIF_SIZE}" height="${GIF_SIZE}" preserveAspectRatio="xMidYMid meet" href="${esc(ctx.images.coding)}"/>`);
      return { svg: `<g aria-label="control-plane">${out.join("")}</g>` };
    },
  };
}
