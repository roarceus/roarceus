import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Config } from "../config.ts";
import type { Stats } from "../compute/index.ts";
import type { RenderContext } from "./context.ts";
import { dataUri } from "./images.ts";
import { renderCluster } from "./cluster.ts";
import { clusterAlt } from "./alt.ts";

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

export interface RenderOutput {
  files: Array<{ path: string; bytes: number }>;
  alt: string;
  height: number;
}

export async function renderAll(config: Config, stats: Stats, outDir: string): Promise<RenderOutput> {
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

  mkdirSync(outDir, { recursive: true });
  const path = join(outDir, "cluster.svg");
  writeFileSync(path, cluster.svg, "utf8");
  const bytes = Buffer.byteLength(cluster.svg);
  if (bytes > SIZE_BUDGET) {
    console.warn(`⚠ ${path} is ${(bytes / 1024 / 1024).toFixed(2)} MB, over the 2 MB budget. Shrink images (npm run prep-images).`);
  }
  return { files: [{ path, bytes }], alt, height: cluster.height };
}
