// Palette and type from SPEC.md section 7 and design/reference.html.

export const C = {
  page: "#07131b",
  dot: "#10262f",
  face: "#0d1f28",
  top: "#1a3d4a",
  side: "#08161d",
  border: "#2b4c59",
  pod: "#13303c",
  text: "#eef5f6",
  muted: "#a9bfc6",
  ember: "#ff8a4c",
  link: "#ffb48f",
  green: "#62d977",
  bars: "#55d3a8",
  barHead: "#eafff6",
  cable: "#3d6372",
  floor: "#10262f",
  amber: "#f2c14b",
  purple: "#bbaeff",
  rec: "#ff8078",
  tabInk: "#1a0d05",
} as const;

export type Family = "inter" | "mono";
export type Weight = 400 | 600 | 700;

export const FONT_STACK: Record<Family, string> = {
  inter: "Inter, system-ui, sans-serif",
  mono: "'JetBrains Mono', ui-monospace, Menlo, monospace",
};

/** Source files for each face that gets embedded. */
export const FONT_FILES: Record<string, string> = {
  "inter-400": "fonts/Inter-Regular.ttf",
  "inter-600": "fonts/Inter-SemiBold.ttf",
  "inter-700": "fonts/Inter-Bold.ttf",
  "mono-400": "fonts/JetBrainsMono-Regular.ttf",
  "mono-700": "fonts/JetBrainsMono-Bold.ttf",
};

/** Frame geometry, from the reference's CSS faces (border 1.5, top face skewed, side face skewed). */
export const FRAME = {
  stroke: 1.5,
  // Border width used for spacing. The reference's 1.5 px CSS borders lay out as 1 px at 1x zoom,
  // so content and heights use 1 to land on the same pixels; the stroke is still drawn at 1.5.
  layoutBorder: 1,
  depthX: 18, // how far the top/side faces lean right
  depthY: 11.5, // how far they rise
  padTop: 24,
  padX: 18,
  padBottom: 18,
};
