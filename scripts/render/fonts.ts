// Subsets each embedded face to the characters actually drawn and returns @font-face rules
// with base64 WOFF2 data. Inter and JetBrains Mono are OFL, which allows embedding.
import { readFileSync } from "node:fs";
import subsetFont from "subset-font";
import { FONT_FILES } from "./theme.ts";

const FAMILY_NAME: Record<string, string> = { inter: "Inter", mono: "JetBrains Mono" };

export async function fontFaceCss(glyphs: Map<string, string>): Promise<string> {
  const rules: string[] = [];
  for (const [k, chars] of [...glyphs].sort()) {
    if (!chars) continue;
    const [family, weight] = k.split("-") as [string, string];
    const file = FONT_FILES[k];
    if (!file) throw new Error(`No font file for ${k}`);
    // Space is always needed for xml:space="preserve" runs.
    const woff2 = await subsetFont(readFileSync(file), chars + " ", { targetFormat: "woff2" });
    rules.push(
      `@font-face{font-family:'${FAMILY_NAME[family]}';font-weight:${weight};font-style:normal;` +
        `src:url(data:font/woff2;base64,${woff2.toString("base64")}) format('woff2')}`,
    );
  }
  return rules.join("\n");
}
