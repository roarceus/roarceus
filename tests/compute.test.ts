// Unit tests for each compute module on small synthetic inputs.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { formatK, formatThousands, shortDate } from "../scripts/compute/format.ts";
import { computeStreaks, streakCaption } from "../scripts/compute/streaks.ts";
import { computeGrade } from "../scripts/compute/grade.ts";
import { computeLanguages } from "../scripts/compute/languages.ts";
import { computeTrophies, type TrophyInputs } from "../scripts/compute/trophies.ts";
import { computeHpa } from "../scripts/compute/hpa.ts";
import type { Day, Repo } from "../scripts/github/parse.ts";
import { addDays } from "../scripts/dates.ts";

/** Days starting at `start` with the given counts. */
function days(start: string, counts: number[]): Day[] {
  return counts.map((count, i) => ({ date: addDays(start, i), count }));
}

describe("format", () => {
  test("thousands", () => assert.equal(formatThousands(2052), "2,052"));
  test("k formatter", () => {
    assert.equal(formatK(999), "999");
    assert.equal(formatK(1049), "1k");
    assert.equal(formatK(1250), "1.3k");
  });
  test("short date", () => assert.equal(shortDate("2026-01-05"), "jan 5"));
});

describe("streaks", () => {
  test("counts a run and the longest run", () => {
    const s = computeStreaks(days("2026-01-01", [1, 1, 1, 0, 2, 2]), "2026-01-06");
    assert.deepEqual(s.current, { length: 2, start: "2026-01-05", end: "2026-01-06" });
    assert.deepEqual(s.longest, { length: 3, start: "2026-01-01", end: "2026-01-03" });
  });
  test("an empty today keeps the streak alive", () => {
    const s = computeStreaks(days("2026-01-01", [1, 1, 0]), "2026-01-03");
    assert.deepEqual(s.current, { length: 2, start: "2026-01-01", end: "2026-01-02" });
  });
  test("an empty yesterday breaks it", () => {
    const s = computeStreaks(days("2026-01-01", [1, 0, 0]), "2026-01-03");
    assert.equal(s.current.length, 0);
    assert.equal(streakCaption(s), "no current streak, longest jan 1 to jan 1");
  });
  test("a tie keeps the earlier longest streak", () => {
    const s = computeStreaks(days("2026-01-01", [1, 1, 0, 1, 1]), "2026-01-05");
    assert.equal(s.longest.start, "2026-01-01");
  });
  test("future days are ignored", () => {
    const s = computeStreaks(days("2026-01-01", [1, 1, 5]), "2026-01-02");
    assert.equal(s.current.length, 2);
  });
});

describe("grade", () => {
  test("zero activity is C", () => {
    assert.equal(computeGrade({ commits: 0, prs: 0, issues: 0, reviews: 0, stars: 0, followers: 0 }).level, "C");
  });
  test("huge activity is S", () => {
    const g = computeGrade({ commits: 1e5, prs: 1e5, issues: 1e5, reviews: 1e5, stars: 1e7, followers: 1e6 });
    assert.equal(g.level, "S");
  });
  test("matches the github-readme-stats formula on known inputs", () => {
    const g = computeGrade({ commits: 1049, prs: 231, issues: 160, reviews: 11, stars: 10, followers: 7 });
    assert.equal(g.percentile.toFixed(2), "34.89");
    assert.equal(g.level, "A-");
  });
});

function repo(name: string, langs: Array<[string, number]>, extra: Partial<Repo> = {}): Repo {
  return {
    name,
    isPrivate: false,
    stars: 0,
    createdAt: "2020-06-01T00:00:00Z",
    languages: langs.map(([n, size]) => ({ name: n, color: null, size })),
    ...extra,
  };
}

describe("languages", () => {
  const opts = { hide: ["HTML"], size_weight: 0.3, count_weight: 0.7, count: 2 };
  test("weights size and per-language repo count, hides case-insensitively, keeps top N", () => {
    const out = computeLanguages(
      [repo("a", [["Go", 1000], ["html", 9e9]]), repo("b", [["Go", 1000], ["Rust", 8000]]), repo("c", [["C", 1]])],
      opts,
    );
    assert.deepEqual(out.map((l) => [l.name, l.repos, l.bytes]), [["Go", 2, 2000], ["Rust", 1, 8000]]);
    const go = 2000 ** 0.3 * 2 ** 0.7;
    const rust = 8000 ** 0.3;
    assert.ok(Math.abs(out[0]!.percent - (go / (go + rust)) * 100) < 1e-9);
    assert.equal(out[0]!.ofMax, 1);
  });
  test("no languages gives an empty list", () => assert.deepEqual(computeLanguages([], opts), []));
});

describe("trophies", () => {
  const base: TrophyInputs = {
    stars: 0, commits: 0, followers: 0, issues: 0, pullRequests: 0, ownedReposTotal: 0, reviews: 0,
    // 59 days old: Experience score 0, below its C threshold of 2.
    organizations: 0, accountCreatedAt: "2022-01-01T00:00:00Z", repos: [], now: new Date("2022-03-01T00:00:00Z"),
  };
  const ids = (t: ReturnType<typeof computeTrophies>) => t.map((x) => `${x.id} ${x.rank}`);

  test("nothing earned for a fresh account", () => assert.deepEqual(computeTrophies(base), []));
  test("thresholds are inclusive and pick the highest rank met", () => {
    assert.deepEqual(ids(computeTrophies({ ...base, stars: 9 })), ["Stars C"]);
    assert.deepEqual(ids(computeTrophies({ ...base, stars: 10 })), ["Stars B"]);
    assert.deepEqual(ids(computeTrophies({ ...base, stars: 5000 })), ["Stars SSS"]);
  });
  test("experience uses the earlier of account and oldest repo", () => {
    const t = computeTrophies({
      ...base,
      now: new Date("2023-01-01T00:00:00Z"),
      repos: [repo("old", [], { createdAt: "2021-01-01T00:00:00Z" })], // 730 days → score 7 → B
    });
    assert.deepEqual(ids(t), ["Experience B"]);
  });
  test("secrets: Joined2020, Organizations, AllSuperRank, MultiLanguage", () => {
    const langs = Array.from({ length: 10 }, (_, i) => repo(`r${i}`, [[`L${i}`, 1]]));
    const t = computeTrophies({
      ...base,
      accountCreatedAt: "2020-03-01T00:00:00Z",
      now: new Date("2020-03-02T00:00:00Z"),
      organizations: 3,
      stars: 200, commits: 1000, followers: 200, issues: 200, pullRequests: 200, ownedReposTotal: 40, reviews: 45,
      repos: langs.map((r) => ({ ...r, createdAt: "2020-03-01T00:00:00Z" })),
    });
    assert.deepEqual(ids(t).slice(0, 4), ["MultiLanguage SECRET", "AllSuperRank SECRET", "Joined2020 SECRET", "Organizations SECRET"]);
  });
  test("MultiLanguage only counts the top 2 languages of each repo", () => {
    const repos = Array.from({ length: 4 }, (_, i) => repo(`r${i}`, [[`A${i}`, 3], [`B${i}`, 2], [`C${i}`, 1]]));
    assert.equal(computeTrophies({ ...base, repos }).some((t) => t.id === "MultiLanguage"), false); // 8 distinct
  });
});

describe("hpa", () => {
  test("30 days ending today, missing days are zero, floor of 1", () => {
    const h = computeHpa([], "2026-03-01");
    assert.equal(h.days.length, 30);
    assert.equal(h.days[0]?.date, "2026-01-31");
    assert.equal(h.days.at(-1)?.date, "2026-03-01");
    assert.equal(h.max, 1);
  });
  test("scales to the window max", () => {
    // Feb 1–28 get 0…27; today (Mar 1) is missing and counts as 0.
    const h = computeHpa(days("2026-02-01", Array.from({ length: 28 }, (_, i) => i)), "2026-03-01");
    assert.equal(h.max, 27);
    assert.equal(h.days.at(-1)?.count, 0);
  });
});
