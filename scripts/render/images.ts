import { readFileSync } from "node:fs";
import { extname } from "node:path";

const MIME: Record<string, string> = {
  ".gif": "image/gif",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

/** Base64 data URI for an image file, for embedding in the SVG. */
export function dataUri(path: string): string {
  const mime = MIME[extname(path).toLowerCase()];
  if (!mime) throw new Error(`Unsupported image type: ${path}`);
  return `data:${mime};base64,${readFileSync(path).toString("base64")}`;
}
