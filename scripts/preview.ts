// Renders everything from fixtures, with no network. (Stage 2: parse and compute, print the values.)
import { loadConfig } from "./config.ts";
import { loadFixture } from "./fixtures.ts";
import { parseRaw } from "./github/parse.ts";
import { computeStats } from "./compute/index.ts";
import { summarize, summarizeStats } from "./summary.ts";

try {
  const config = loadConfig();
  const raw = loadFixture();
  const data = parseRaw(raw);
  console.log(summarize(data));
  console.log(summarizeStats(computeStats(data, config, new Date(raw.recordedAt))));
} catch (err) {
  console.error(`✖ ${(err as Error).message}`);
  process.exit(1);
}
