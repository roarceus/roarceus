import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import type { Config } from "../config.ts";
import type { Stats } from "../compute/index.ts";
import type { RenderContext } from "./context.ts";
import { dataUri } from "./images.ts";
import { renderCluster } from "./cluster.ts";
import { clusterAlt } from "./alt.ts";
import { renderLinkButton } from "./linkButton.ts";
import { linkEntries, renderReadme } from "./readme.ts";

export const WORKFLOW_PATH = ".github/workflows/render.yml";
const DEFAULT_REFRESH = "6h";
export const SIZE_BUDGET = 2 * 1024 * 1024;

/** "17 *\/6 * * *" → "6h", read from the workflow so the panel always states the real interval. */
export function refreshLabel(workflowPath = WORKFLOW_PATH): string {
  if (!existsSync(workflowPath)) return DEFAULT_REFRESH;
  const cron = readFileSync(workflowPath, "utf8").match(/cron:\s*["']([^"']+)["']/)?.[1];
  if (!cron) return DEFAULT_REFRESH;
  const [min, hour] = cron.trim().split(/\s+/);
  const every = (field?: string) => field?.match(/^\*\/(\d+)$/)?.[1];
  if (every(hour)) return `${every(hour)}h`;
  if (hour === "*" && every(min)) return `${every(min)}m`;
  if (hour === "*") return "1h";
  return "24h";
}

export interface RenderTargets {
  assetsDir: string; // e.g. "assets"
  readmePath: string; // e.g. "README.md"; the README refers to assets/ relative to itself
}

export interface RenderOutput {
  files: Array<{ path: string; bytes: number }>;
  removed: string[];
  alt: string;
  height: number;
}

/** Renders everything in memory first, then writes all files: a failure never leaves half an update. */
export async function renderAll(config: Config, stats: Stats, targets: RenderTargets): Promise<RenderOutput> {
  const ctx: RenderContext = {
    config,
    stats,
    images: {
      wave: dataUri(config.images.wave),
      coding: dataUri(config.images.coding),
      logo: dataUri(config.featured.logo),
    },
    refreshLabel: refreshLabel(),
  };
  const alt = clusterAlt(config, stats);
  const cluster = await renderCluster(ctx, alt);
  const outputs: Array<{ path: string; content: string }> = [{ path: join(targets.assetsDir, "cluster.svg"), content: cluster.svg }];

  const links = linkEntries(config);
  for (const [i, l] of links.entries()) {
    const b = await renderLinkButton({ route: l.route, label: l.label, title: `${l.label} link` }, i * 0.43);
    outputs.push({ path: join(targets.assetsDir, `link-${l.route}.svg`), content: b.svg });
  }
  outputs.push({ path: targets.readmePath, content: renderReadme(config, alt) });

  mkdirSync(targets.assetsDir, { recursive: true });
  for (const o of outputs) writeFileSync(o.path, o.content, "utf8");

  // Drop buttons for links that were removed from the config.
  const keep = new Set(links.map((l) => `link-${l.route}.svg`));
  const removed: string[] = [];
  for (const f of readdirSync(targets.assetsDir)) {
    if (/^link-.+\.svg$/.test(f) && !keep.has(f)) {
      rmSync(join(targets.assetsDir, f));
      removed.push(join(targets.assetsDir, f));
    }
  }

  const bytes = Buffer.byteLength(cluster.svg);
  if (bytes > SIZE_BUDGET) {
    console.warn(`⚠ cluster.svg is ${(bytes / 1024 / 1024).toFixed(2)} MB, over the 2 MB budget. Shrink images (npm run prep-images).`);
  }
  return {
    files: outputs.map((o) => ({ path: o.path, bytes: Buffer.byteLength(o.content) })),
    removed,
    alt,
    height: cluster.height,
  };
}
