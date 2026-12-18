// Profile views, from the komarev counter (https://github.com/antonkomarev/github-profile-views-counter).
//
// The README loads komarev's invisible `style=pixel` image; komarev adds a view only for requests
// from GitHub's image proxy (user agent "github-camo"), so every profile view counts as it happens.
// The generator reads the total here, with an ordinary user agent, which does not add a view, and
// draws it in the ingress panel. The panel's number is therefore as fresh as the last render.
import { existsSync, readFileSync } from "node:fs";

const KOMAREV = "https://komarev.com/ghpvc/";

/** The invisible counter image for the README: loading it through GitHub is what counts a view. */
export function pixelUrl(username: string): string {
  return `${KOMAREV}?username=${encodeURIComponent(username)}&style=pixel`;
}

/** Reads the exact view count from komarev's badge (no `abbreviated`, so "2,057", not "2.1K"). */
export async function fetchViews(username: string, fetchFn: typeof fetch = fetch): Promise<number> {
  const res = await fetchFn(`${KOMAREV}?username=${encodeURIComponent(username)}`, {
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`komarev answered ${res.status}`);
  return parseBadge(await res.text());
}

/** The count is the badge's last <text>, e.g. <text x="99" y="14">2,057</text>. */
export function parseBadge(svg: string): number {
  const texts = [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]!.trim());
  const last = texts.at(-1) ?? "";
  if (!/^\d{1,3}(,\d{3})*$|^\d+$/.test(last)) throw new Error(`komarev badge has no exact count (got "${last}")`);
  return Number(last.replace(/,/g, ""));
}

/** The alt text the ingress slice carries; also how the next run finds the last known count. */
export function viewsAlt(views: number): string {
  return `${views.toLocaleString("en-US")} requests served`;
}

/** The count the README was last rendered with, read back from the ingress slice's alt text. */
export function previousViews(readmePath = "README.md"): number | undefined {
  if (!existsSync(readmePath)) return undefined;
  const m = readFileSync(readmePath, "utf8").match(/([\d,]+) requests served/);
  return m ? Number(m[1]!.replace(/,/g, "")) : undefined;
}

/**
 * Live count, or, if komarev can't be reached, the last rendered one, so a komarev outage
 * neither blocks the stats refresh nor makes the number jump. Undefined only on a first run with
 * komarev down; the panel then leaves the line out.
 */
export async function resolveViews(username: string, readmePath = "README.md", fetchFn: typeof fetch = fetch): Promise<{ views?: number; source: string }> {
  try {
    return { views: await fetchViews(username, fetchFn), source: "komarev" };
  } catch (err) {
    const prev = previousViews(readmePath);
    return { views: prev, source: `last render (komarev failed: ${(err as Error).message})` };
  }
}
