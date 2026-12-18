import type { Config } from "../config.ts";
import type { GitHubData } from "../github/parse.ts";
import { formatK, formatThousands } from "./format.ts";
import { computeGrade, type Grade } from "./grade.ts";
import { computeHpa, type HpaSeries } from "./hpa.ts";
import { computeLanguages, type LanguageStat } from "./languages.ts";
import { computeStreaks, streakCaption, type Streaks } from "./streaks.ts";
import { computeTrophies, type Trophy } from "./trophies.ts";

export interface Metric {
  label: string;
  value: string;
  accent?: boolean; // drawn in ember, like "current streak" in the reference
}

export interface Stats {
  totals: {
    contributions: number;
    commits: number; // last year, per count_private
    pullRequests: number;
    issues: number;
    stars: number;
    contributedTo: number;
  };
  streaks: Streaks;
  streakCaption: string;
  grade: Grade;
  metrics: Metric[]; // metrics-server panel, in display order
  languages: LanguageStat[];
  trophies: Trophy[];
  hpa: HpaSeries;
}

export function computeStats(data: GitHubData, config: Config, now: Date): Stats {
  const contributions = data.years.reduce((s, y) => s + y.total, 0);
  const commits = data.commitsLastYear + (config.stats.count_private ? data.restrictedLastYear : 0);
  const issues = data.openIssues + data.closedIssues;
  const stars = data.repos.reduce((s, r) => s + r.stars, 0);

  const streaks = computeStreaks(data.days, data.today);
  const grade = computeGrade({
    commits,
    prs: data.pullRequests,
    issues,
    reviews: data.reviewsLastYear,
    stars,
    followers: data.followers,
  });

  const metrics: Metric[] = [
    { label: "contributions", value: formatThousands(contributions) },
    { label: "current streak", value: `${streaks.current.length}d`, accent: true },
    { label: "longest streak", value: `${streaks.longest.length}d` },
    { label: "commits (1y)", value: formatK(commits) },
    { label: "pull requests", value: formatThousands(data.pullRequests) },
    { label: "issues", value: formatThousands(issues) },
    { label: "stars", value: formatThousands(stars) },
    // Other people's repos contributed to in the last year (GitHub excludes your own).
    { label: "external repos", value: formatThousands(data.contributedTo) },
    { label: "grade", value: grade.level },
  ];

  const trophies = computeTrophies({
    stars,
    commits: data.commitsLastYear + data.restrictedLastYear, // SPEC 6.5: always incl. restricted
    followers: data.followers,
    issues,
    pullRequests: data.pullRequests,
    ownedReposTotal: data.ownedReposTotal,
    reviews: data.reviewsLastYear,
    organizations: data.organizations,
    accountCreatedAt: data.createdAt,
    repos: data.repos,
    now,
  });

  return {
    totals: { contributions, commits, pullRequests: data.pullRequests, issues, stars, contributedTo: data.contributedTo },
    streaks,
    streakCaption: streakCaption(streaks),
    grade,
    metrics,
    languages: computeLanguages(data.repos, config.languages),
    trophies,
    hpa: computeHpa(data.days, data.today),
  };
}
