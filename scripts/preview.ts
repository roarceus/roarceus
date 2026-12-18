// Renders everything from fixtures, with no network. (Stage 1: parse the fixture and print it.)
import { loadConfig } from "./config.ts";
import { loadFixture } from "./fixtures.ts";
import { parseRaw } from "./github/parse.ts";
import { summarize } from "./summary.ts";

try {
  loadConfig();
  const data = parseRaw(loadFixture());
  console.log(summarize(data));
} catch (err) {
  console.error(`✖ ${(err as Error).message}`);
  process.exit(1);
}
