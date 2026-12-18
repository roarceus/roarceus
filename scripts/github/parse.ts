import { addDays, dateInZone, isIsoDate } from "../dates.ts";
import type { RawResponses } from "./fetch.ts";

export interface RepoLanguage {
  name: string;
  color: string | null;
  size: number;
}

export interface Repo {
  name: string;
  isPrivate: boolean;
  stars: number;
  createdAt: string;
  languages: RepoLanguage[]; // largest first, at most 10
}

export interface Day {
  date: string; // YYYY-MM-DD, exactly as GitHub's calendar returns it
  count: number;
}

/** Everything the compute modules need, validated. */
export interface GitHubData {
  login: string;
  createdAt: string;
  today: string; // YYYY-MM-DD in the configured timezone, at the time of the run
  followers: number;
  organizations: number;
  pullRequests: number;
  openIssues: number;
  closedIssues: number;
  contributedTo: number;
  commitsLastYear: number;
  restrictedLastYear: number;
  reviewsLastYear: number;
  ownedReposTotal: number; // forks included
  repos: Repo[]; // owned, non-fork
  years: Array<{ year: number; total: number }>;
  days: Day[]; // every date from the first calendar day to today, in order, no gaps
}

export class DataError extends Error {}

/** Reads a required value; throws on missing/null so a run never continues with partial data. */
function need<T = unknown>(obj: unknown, path: string): T {
  let cur: unknown = obj;
  for (const key of path.split(".")) {
    if (cur === null || typeof cur !== "object") {
      throw new DataError(`GitHub response is missing required field: ${path}`);
    }
    cur = (cur as Record<string, unknown>)[key];
  }
  if (cur === undefined || cur === null) throw new DataError(`GitHub response is missing required field: ${path}`);
  return cur as T;
}

function needCount(obj: unknown, path: string): number {
  const v = need(obj, path);
  if (typeof v !== "number" || !Number.isInteger(v) || v < 0) {
    throw new DataError(`GitHub field ${path} should be a non-negative integer, got ${JSON.stringify(v)}`);
  }
  return v;
}

export function parseRaw(raw: RawResponses): GitHubData {
  const u = need(raw.user, "user");
  const today = dateInZone(new Date(raw.recordedAt), raw.timezone);

  const repos: Repo[] = [];
  let expectedRepos: number | undefined;
  for (const page of raw.repoPages) {
    const conn = need(page, "user.repositories");
    expectedRepos = needCount(conn, "totalCount");
    for (const node of need<unknown[]>(conn, "nodes")) {
      repos.push({
        name: need<string>(node, "name"),
        isPrivate: Boolean((node as { isPrivate?: boolean }).isPrivate),
        stars: needCount(node, "stargazerCount"),
        createdAt: need<string>(node, "createdAt"),
        languages: need<unknown[]>(node, "languages.edges").map((e) => ({
          name: need<string>(e, "node.name"),
          color: (e as { node: { color?: string | null } }).node.color ?? null,
          size: needCount(e, "size"),
        })),
      });
    }
  }
  if (expectedRepos === undefined) throw new DataError("No repository pages in GitHub response");
  if (repos.length !== expectedRepos) {
    throw new DataError(`Fetched ${repos.length} owned repos but GitHub reports ${expectedRepos}; pagination incomplete`);
  }

  // Merge every year's calendar into one map. Ranges don't overlap, but if GitHub ever
  // returns a date twice the values are identical, so last-wins is safe.
  const years: Array<{ year: number; total: number }> = [];
  const byDate = new Map<string, number>();
  const keys = Object.keys(raw.calendar).filter((k) => /^y\d{4}$/.test(k)).sort();
  if (keys.length === 0) throw new DataError("GitHub response has no contribution calendar");
  for (const key of keys) {
    const cal = need(raw.calendar[key], "contributionCalendar");
    years.push({ year: Number(key.slice(1)), total: needCount(cal, "totalContributions") });
    for (const week of need<unknown[]>(cal, "weeks")) {
      for (const day of need<unknown[]>(week, "contributionDays")) {
        const date = need<string>(day, "date");
        if (!isIsoDate(date)) throw new DataError(`Bad calendar date from GitHub: ${date}`);
        byDate.set(date, needCount(day, "contributionCount"));
      }
    }
  }

  // Drop future dates, then require a gap-free run of days ending today.
  const dates = [...byDate.keys()].filter((d) => d <= today).sort();
  const first = dates[0];
  if (!first) throw new DataError("Contribution calendar is empty");
  const days: Day[] = [];
  for (let d = first; d <= today; d = addDays(d, 1)) {
    const count = byDate.get(d);
    if (count === undefined) {
      // Today may legitimately be missing if GitHub's calendar day hasn't rolled over yet.
      if (d === today) {
        days.push({ date: d, count: 0 });
        continue;
      }
      throw new DataError(`Contribution calendar has a gap at ${d}`);
    }
    days.push({ date: d, count });
  }

  return {
    login: need<string>(u, "login"),
    createdAt: need<string>(u, "createdAt"),
    today,
    followers: needCount(u, "followers.totalCount"),
    organizations: needCount(u, "organizations.totalCount"),
    pullRequests: needCount(u, "pullRequests.totalCount"),
    openIssues: needCount(u, "openIssues.totalCount"),
    closedIssues: needCount(u, "closedIssues.totalCount"),
    contributedTo: needCount(u, "repositoriesContributedTo.totalCount"),
    commitsLastYear: needCount(u, "contributionsCollection.totalCommitContributions"),
    restrictedLastYear: needCount(u, "contributionsCollection.restrictedContributionsCount"),
    reviewsLastYear: needCount(u, "contributionsCollection.totalPullRequestReviewContributions"),
    ownedReposTotal: needCount(u, "allOwnedRepos.totalCount"),
    repos,
    years,
    days,
  };
}
