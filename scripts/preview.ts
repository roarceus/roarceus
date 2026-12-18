// Renders every SVG from the recorded fixture, with no network, into preview/ (gitignored).
//   npm run preview
import { loadConfig } from "./config.ts";
import { loadFixture } from "./fixtures.ts";
import { parseRaw } from "./github/parse.ts";
import { computeStats } from "./compute/index.ts";
import { renderAll } from "./render/index.ts";
import { summarizeStats } from "./summary.ts";

try {
  const config = loadConfig();
  const raw = loadFixture();
  const stats = computeStats(parseRaw(raw), config, new Date(raw.recordedAt));
  console.log(summarizeStats(stats));
  const out = await renderAll(config, stats, { assetsDir: "preview/assets", readmePath: "preview/README.md" });
  for (const f of out.files) console.log(`wrote ${f.path} (${(f.bytes / 1024).toFixed(1)} KB)`);
  console.log(`alt: ${out.alt}`);
} catch (err) {
  console.error(`✖ ${(err as Error).stack ?? err}`);
  process.exit(1);
}
