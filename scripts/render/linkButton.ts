// One clickable link button in the ingress style: port LED, label, flowing arrow.
// The /route text is left out so all buttons fit one row; the ingress panel still draws the routes.
// Each button is its own small SVG (README wraps it in <a>), with its own subset font.
import { C } from "./theme.ts";
import { baseline, esc, measure, r, resetGlyphs, text, usedGlyphs } from "./text.ts";
import { fontFaceCss } from "./fonts.ts";

export const BUTTON_H = 34;

const CSS = `
.flow{animation:flow 1.1s linear infinite}
@keyframes flow{to{stroke-dashoffset:-16}}
.led{animation:led 2.6s steps(1,end) infinite}
@keyframes led{0%{opacity:1}55%{opacity:.3}70%{opacity:1}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
`;

export interface ButtonSpec {
  route: string; // names the file link-<route>.svg
  label: string;
  title: string; // accessible name inside the SVG
}

export async function renderLinkButton(b: ButtonSpec, ledDelay = 0): Promise<{ svg: string; width: number }> {
  resetGlyphs();
  const mono = { family: "mono" as const, size: 13 };
  const wLabel = measure(b.label, mono);
  const ax = 26 + wLabel + 8;
  const width = Math.ceil(ax + 24 + 12);
  const mid = BUTTON_H / 2;
  const base = baseline(mid - 9, 18, mono);

  const body = [
    `<rect x=".75" y=".75" width="${width - 1.5}" height="${BUTTON_H - 1.5}" rx="6" fill="${C.face}" stroke="${C.border}" stroke-width="1.5"/>`,
    `<rect class="led" style="animation-delay:${ledDelay.toFixed(2)}s" x="12" y="${mid - 3}" width="6" height="6" rx="1" fill="${C.green}"/>`,
    text(b.label, { ...mono, x: 26, y: base, fill: C.link }),
    `<line x1="${r(ax)}" y1="${mid}" x2="${r(ax + 20)}" y2="${mid}" stroke="${C.cable}" stroke-width="1.5"/>`,
    `<line class="flow" x1="${r(ax)}" y1="${mid}" x2="${r(ax + 20)}" y2="${mid}" stroke="${C.ember}" stroke-width="1.5" stroke-dasharray="2 6"/>`,
    `<path d="M${r(ax + 18)} ${mid - 4} L${r(ax + 24)} ${mid} L${r(ax + 18)} ${mid + 4}" fill="none" stroke="${C.ember}" stroke-width="1.5"/>`,
  ].join("");

  const fonts = await fontFaceCss(usedGlyphs());
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${BUTTON_H}" viewBox="0 0 ${width} ${BUTTON_H}" role="img" aria-labelledby="t">` +
    `<title id="t">${esc(b.title)}</title><style>${fonts}${CSS}</style>${body}</svg>`;
  return { svg, width };
}
