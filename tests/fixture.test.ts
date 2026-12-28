// End-to-end compute against the recorded fixture (fixtures/github.json, recorded 2026-12-18).
// If you re-record, these expectations move with your real numbers: update them deliberately.
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadConfig } from "../scripts/config.ts";
import { loadFixture } from "../scripts/fixtures.ts";
import { parseRaw } from "../scripts/github/parse.ts";
import { computeStats } from "../scripts/compute/index.ts";

const raw = loadFixture();
const data = parseRaw(raw);
const stats = computeStats(data, loadConfig(), new Date(raw.recordedAt));

test("fixture parses to a gap-free calendar ending today", () => {
  assert.equal(data.today, "2026-12-18");
  assert.equal(data.days.at(-1)?.date, "2026-12-18");
});

test("metrics panel", () => {
  assert.deepEqual(
    Object.fromEntries(stats.metrics.map((m) => [m.label, m.value])),
    {
      contributions: "2,054",
      "current streak": "25d",
      "longest streak": "131d",
      "commits (1y)": "1k",
      "pull requests": "231",
      issues: "160",
      stars: "10",
      "external repos": "2",
      grade: "A-",
    },
  );
});

test("streak caption", () => {
  assert.equal(stats.streakCaption, "streak nov 24 to dec 18, longest jan 21 to may 31");
});

test("grade is A-", () => {
  assert.equal(stats.grade.level, "A-");
});

test("trophies: earned only, in fixed display order", () => {
  assert.deepEqual(
    stats.trophies.map((t) => `${t.id} ${t.rank}`),
    [
      "MultiLanguage SECRET",
      "LongTimeUser SECRET",
      "Commits S",
      "PullRequest S",
      "Issues AAA",
      "Repositories AAA",
      "Experience AAA",
      "Reviews A",
      "Stars B",
      "Followers C",
    ],
  );
});

test("languages follow the spec formula (per-language repo counts)", () => {
  // Differs from the old card, which inherited a shared-counter bug from github-readme-stats.
  assert.deepEqual(
    stats.languages.map((l) => `${l.name} ${l.percent.toFixed(1)}`),
    [
      "JavaScript 34.1",
      "Python 33.0",
      "TypeScript 16.2",
      "Go 4.3",
      "Astro 3.2",
      "Dockerfile 3.0",
      "HCL 2.9",
      "Shell 1.3",
      "Solidity 1.1",
      "PowerShell 0.9",
    ],
  );
});

test("hpa: 30 days ending today", () => {
  assert.equal(stats.hpa.days.length, 30);
  assert.equal(stats.hpa.days[0]?.date, "2026-11-19");
  assert.equal(stats.hpa.days.at(-1)?.date, "2026-12-18");
  assert.equal(stats.hpa.max, 87);
});
