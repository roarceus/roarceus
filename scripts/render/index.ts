import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import type { Config } from "../config.ts";
import type { Stats } from "../compute/index.ts";
import type { RenderContext } from "./context.ts";
import { dataUri } from "./images.ts";
import { renderCluster } from "./cluster.ts";
import { renderReadme, type SliceRef } from "./readme.ts";

export const WORKFLOW_PATH = ".github/workflows/render.yml";
const DEFAULT_REFRESH = "1h";
export const SIZE_BUDGET = 2 * 1024 * 1024;

/** "17 * * * *" → "1h", "17 *\/6 * * *" → "6h": read from the workflow so the panel always states the real interval. */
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
  views?: number; // profile views for "requests served"; the line is left out when unknown
}

export interface RenderOutput {
  files: Array<{ path: string; bytes: number }>;
  removed: string[];
  height: number;
  clusterBytes: number; // all slices together
}

/** Generated files this renderer owns in assets/; anything else there is left alone. */
const OWNED = /^(cluster(-\d\d-[\w-]+)?|link-[\w-]+)\.svg$/;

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
    views: targets.views,
  };
  const cluster = await renderCluster(ctx);
  const refs: SliceRef[] = cluster.slices.map((s, i) => ({
    file: `cluster-${String(i + 1).padStart(2, "0")}-${s.name}.svg`,
    href: s.href,
    alt: s.alt,
  }));
  const outputs: Array<{ path: string; content: string }> = cluster.slices.map((s, i) => ({
    path: join(targets.assetsDir, refs[i]!.file),
    content: s.svg,
  }));
  outputs.push({ path: targets.readmePath, content: renderReadme(config, refs) });

  mkdirSync(targets.assetsDir, { recursive: true });
  for (const o of outputs) writeFileSync(o.path, o.content, "utf8");

  // Remove generated files from earlier layouts (old cluster.svg, link buttons, renamed slices).
  const keep = new Set(refs.map((r) => r.file));
  const removed: string[] = [];
  for (const f of readdirSync(targets.assetsDir)) {
    if (OWNED.test(f) && !keep.has(f)) {
      rmSync(join(targets.assetsDir, f));
      removed.push(join(targets.assetsDir, f));
    }
  }

  const clusterBytes = cluster.slices.reduce((s, x) => s + Buffer.byteLength(x.svg), 0);
  if (clusterBytes > SIZE_BUDGET) {
    console.warn(`⚠ cluster slices total ${(clusterBytes / 1024 / 1024).toFixed(2)} MB, over the 2 MB budget. Shrink images (npm run prep-images).`);
  }
  return {
    files: outputs.map((o) => ({ path: o.path, bytes: Buffer.byteLength(o.content) })),
    removed,
    height: cluster.height,
    clusterBytes,
  };
}
