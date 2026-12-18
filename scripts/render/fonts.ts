// Subsets each embedded face to the characters actually drawn and returns @font-face rules
// with base64 WOFF2 data. Inter and JetBrains Mono are OFL, which allows embedding.
import { readFileSync } from "node:fs";
import subsetFont from "subset-font";
import { FONT_FILES } from "./theme.ts";

const FAMILY_NAME: Record<string, string> = { inter: "Inter", mono: "JetBrains Mono" };

/**
 * Added to every subset that already draws a digit, so a number moving from "2,055" to "2,057"
 * does not change the font (a one-line base64 blob, about 10–20 KB). A refresh then changes only
 * the numbers' text, which git stores as a tiny delta instead of rewriting the font every run.
 * A face with no digit draws no number, so it can't gain one on a refresh and is left as it is.
 */
export const STABLE_CHARS = "0123456789,.%";

export async function fontFaceCss(glyphs: Map<string, string>): Promise<string> {
  const rules: string[] = [];
  for (const [k, chars] of [...glyphs].sort()) {
    if (!chars) continue;
    const [family, weight] = k.split("-") as [string, string];
    const file = FONT_FILES[k];
    if (!file) throw new Error(`No font file for ${k}`);
    // Space is always needed for xml:space="preserve" runs; digits only for faces that draw numbers.
    const extra = " " + (/[0-9]/.test(chars) ? STABLE_CHARS : "");
    const woff2 = await subsetFont(readFileSync(file), chars + extra, { targetFormat: "woff2" });
    rules.push(
      `@font-face{font-family:'${FAMILY_NAME[family]}';font-weight:${weight};font-style:normal;` +
        `src:url(data:font/woff2;base64,${woff2.toString("base64")}) format('woff2')}`,
    );
  }
  return rules.join("\n");
}
