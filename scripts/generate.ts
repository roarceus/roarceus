// Entry point: fetch → compute → render → write.
//   npm run generate          live run
//   npm run record            live run + save raw responses to fixtures/github.json
import { loadConfig } from "./config.ts";
import { getToken } from "./env.ts";
import { createClient } from "./github/client.ts";
import { fetchRaw, redactForFixture } from "./github/fetch.ts";
import { parseRaw } from "./github/parse.ts";
import { saveFixture, FIXTURE_PATH } from "./fixtures.ts";
import { summarize, summarizeStats } from "./summary.ts";
import { computeStats } from "./compute/index.ts";
import { renderAll } from "./render/index.ts";
import { resolveViews } from "./views.ts";

async function main() {
  const record = process.argv.includes("--record");
  const config = loadConfig();
  const graphql = createClient(getToken());

  console.log(`Fetching GitHub data for ${config.username}…`);
  const raw = await fetchRaw(graphql, config.username, config.timezone);

  // Parse before recording: a fixture must never hold a response that fails validation.
  const data = parseRaw(raw);
  const stats = computeStats(data, config, new Date(raw.recordedAt));
  console.log(summarize(data));
  console.log(summarizeStats(stats));

  if (record) {
    saveFixture(redactForFixture(raw));
    console.log(`\nRecorded raw responses to ${FIXTURE_PATH}`);
  }

  // Views are best-effort: a komarev outage falls back to the last rendered count, never blocks the run.
  const { views, source } = await resolveViews(config.username, "README.md");
  console.log(`requests served   ${views ?? "unknown"} (${source})`);

  // Only reached when fetch, validation and compute all succeeded: never writes partial numbers.
  const out = await renderAll(config, stats, { assetsDir: "assets", readmePath: "README.md", views });
  for (const f of out.files) console.log(`wrote ${f.path} (${(f.bytes / 1024).toFixed(0)} KB)`);
  for (const f of out.removed) console.log(`removed ${f} (no longer generated)`);
  console.log(`cluster: ${(out.clusterBytes / 1024).toFixed(0)} KB across ${out.files.length - 1} slices`);
}

main().catch((err) => {
  console.error(`\n✖ ${(err as Error).message}`);
  process.exit(1);
});
