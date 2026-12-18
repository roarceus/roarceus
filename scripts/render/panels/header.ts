// Header: kubectl command types in, greeting reveals behind an ember caret, tagline fades in.
import type { RenderContext } from "../context.ts";
import { C } from "../theme.ts";
import { baseline, esc, measure, r, text } from "../text.ts";

export const HEADER_H = 146; // 8 top + 18 + 6 + 56 + 6 + 24 + 28 bottom, as in the reference

export function header(ctx: RenderContext, x: number, y: number): { svg: string; css: string } {
  const { config } = ctx;
  const mono13 = { family: "mono" as const, size: 13 };
  const greet = { family: "inter" as const, size: 48, weight: 700 as const, letterSpacing: -1 };
  const tag = { family: "inter" as const, size: 17 };

  const cmdTop = y + 8;
  const cmdBase = baseline(cmdTop, 18, mono13);
  const prompt = "$ ";
  const cmd = `kubectl config current-context ${config.context}`;
  const cmdX = x + measure(prompt, mono13);

  const h1Top = cmdTop + 18 + 6;
  const gw = measure(config.greeting, greet);
  const caretX = x + gw + 12 - 6;
  const waveX = caretX + 4 + 12;
  const tagTop = h1Top + 56 + 6;

  const chars = (s: string) => [...s].length;
  const svg = [
    text(prompt, { ...mono13, x, y: cmdBase, fill: C.ember }),
    text(
      [{ t: "kubectl config current-context " }, { t: config.context, fill: C.ember }],
      { ...mono13, x: cmdX, y: cmdBase, fill: C.muted, cls: "typed",
        attrs: `style="animation-duration:1.1s;animation-delay:.2s;animation-timing-function:steps(${chars(cmd)},end)"` },
    ),
    text(config.greeting, {
      ...greet, x, y: baseline(h1Top, 56, greet), fill: C.text, cls: "typed",
      attrs: `style="animation-duration:1s;animation-delay:1.5s;animation-timing-function:steps(${chars(config.greeting)},end)"`,
    }),
    // Caret and wave ride along with the reveal, like the flex row in the reference.
    `<g class="shift" style="animation-duration:1s;animation-delay:1.5s;animation-timing-function:steps(${chars(config.greeting)},end)">`,
    `<rect class="caret" x="${r(caretX)}" y="${r(h1Top + 8)}" width="4" height="40" fill="${C.ember}"/>`,
    `<clipPath id="wave-clip"><rect x="${r(waveX)}" y="${r(h1Top + 10)}" width="36" height="36" rx="8"/></clipPath>`,
    `<rect x="${r(waveX)}" y="${r(h1Top + 10)}" width="36" height="36" rx="8" fill="${C.pod}"/>`,
    `<image clip-path="url(#wave-clip)" x="${r(waveX)}" y="${r(h1Top + 10)}" width="36" height="36" preserveAspectRatio="xMidYMid meet" href="${esc(ctx.images.wave)}"/>`,
    `</g>`,
    text(config.tagline, { ...tag, x, y: baseline(tagTop, 24, tag), fill: C.muted, cls: "fadein" }),
  ].join("");

  const css = `@keyframes shift{from{transform:translateX(${r(-gw)}px)}to{transform:none}}`;
  return { svg, css };
}
