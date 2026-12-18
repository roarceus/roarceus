import type { Config } from "../config.ts";
import type { Stats } from "../compute/index.ts";

export interface RenderContext {
  config: Config;
  stats: Stats;
  /** Data URIs for the embedded images. */
  images: { wave: string; coding: string; logo: string };
  /** How often the Action refreshes, e.g. "6h", shown in metrics-server. */
  refreshLabel: string;
  /** Profile views (komarev), shown as "requests served" in the ingress panel; omitted when unknown. */
  views?: number;
}

/** A panel measured before placement: its natural height, and a renderer for its final box. */
export interface Panel {
  h: number;
  render(x: number, y: number, w: number, h: number): { svg: string; css?: string };
}
