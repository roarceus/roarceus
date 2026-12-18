// Fills README.template.md: the cluster as stacked slices (each linked slice wrapped in <a>), then the view counter.
import { readFileSync } from "node:fs";
import type { Config } from "../config.ts";
import { esc } from "./text.ts";
import { pixelUrl } from "../views.ts";

export const TEMPLATE_PATH = "README.template.md";

export interface SliceRef {
  file: string; // e.g. "cluster-02-control-plane.svg"
  href?: string;
  alt: string;
}

/**
 * The slices as a stack of floated images, each 100% wide. Inline images would each sit in a line
 * box at least one line-height tall, which opens gaps under the short route slices (and big ones
 * on phones); GitHub strips CSS, but keeps align="left", which floats the image out of line layout.
 * GitHub's README box clears floats, so what follows lands below the stack. Because they float,
 * whitespace between them makes no gap, so each slice gets its own line for a readable source.
 * There must be no blank line: it would end the HTML block in Markdown.
 */
export function clusterBlock(slices: SliceRef[]): string {
  return slices
    .map((s) => {
      const img = `<img src="assets/${s.file}" width="100%" align="left" alt="${esc(s.alt)}">`;
      return s.href ? `<a href="${esc(s.href)}">${img}</a>` : img;
    })
    .map((line) => `\n  ${line}`)
    .join("") + "\n";
}

export function renderReadme(config: Config, slices: SliceRef[], template = readFileSync(TEMPLATE_PATH, "utf8")): string {
  const values: Record<string, string> = {
    cluster: clusterBlock(slices),
    username: encodeURIComponent(config.username),
    // Invisible komarev pixel, floated like the slices so it adds no line below them.
    counter: `<img src="${esc(pixelUrl(config.username))}" width="1" height="1" align="left" alt="">`,
  };
  return template.replace(/\{\{(\w+)\}\}/g, (m, k: string) => {
    const v = values[k];
    if (v === undefined) throw new Error(`README.template.md uses unknown placeholder ${m}`);
    return v;
  });
}
