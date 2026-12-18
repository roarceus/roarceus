// Renders every SVG from the recorded fixture, with no network, into preview/ (gitignored).
//   npm run preview
import { loadConfig } from "./config.ts";
import { loadFixture } from "./fixtures.ts";
import { parseRaw } from "./github/parse.ts";
import { computeStats } from "./compute/index.ts";
import { renderAll } from "./render/index.ts";
import { summarizeStats } from "./summary.ts";
import { previousViews } from "./views.ts";

try {
  const config = loadConfig();
  const raw = loadFixture();
  const stats = computeStats(parseRaw(raw), config, new Date(raw.recordedAt));
  console.log(summarizeStats(stats));
  // No network: show the count the committed README was last rendered with.
  const views = previousViews("README.md") ?? 0;
  const out = await renderAll(config, stats, { assetsDir: "preview/assets", readmePath: "preview/README.md", views });
  for (const f of out.files) console.log(`wrote ${f.path} (${(f.bytes / 1024).toFixed(1)} KB)`);
  for (const f of out.removed) console.log(`removed ${f}`);
  console.log(`cluster: ${out.height}px tall, ${(out.clusterBytes / 1024).toFixed(0)} KB across ${out.files.length - 1} slices`);
} catch (err) {
  console.error(`✖ ${(err as Error).stack ?? err}`);
  process.exit(1);
}
