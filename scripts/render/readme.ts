// Fills README.template.md: cluster image with data-driven alt text, then the clickable link row.
import { readFileSync } from "node:fs";
import type { Config } from "../config.ts";
import { esc } from "./text.ts";
import { BUTTON_H } from "./linkButton.ts";

export const TEMPLATE_PATH = "README.template.md";

export interface LinkEntry {
  route: string;
  label: string;
  url: string;
}

/** Links in config order, then the featured project (short_name if set, else name), as SPEC section 3 says. */
export function linkEntries(config: Config): LinkEntry[] {
  const f = config.featured;
  return [
    ...config.links.map((l) => ({ route: l.route, label: l.label, url: l.url })),
    { route: f.deployment, label: f.short_name ?? f.name, url: f.url },
  ];
}

export function renderReadme(config: Config, clusterAlt: string, template = readFileSync(TEMPLATE_PATH, "utf8")): string {
  const row = linkEntries(config)
    .map(
      (l) =>
        `  <a href="${esc(l.url)}"><img src="assets/link-${l.route}.svg" height="${BUTTON_H}" alt="${esc(l.label)}"></a>`,
    )
    .join("\n");
  const values: Record<string, string> = {
    cluster_alt: esc(clusterAlt),
    link_row: row,
    username: encodeURIComponent(config.username),
  };
  const out = template.replace(/\{\{(\w+)\}\}/g, (m, k: string) => {
    const v = values[k];
    if (v === undefined) throw new Error(`README.template.md uses unknown placeholder ${m}`);
    return v;
  });
  return out;
}
