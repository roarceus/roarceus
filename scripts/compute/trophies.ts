// Ported from ryo-ma/github-profile-trophy (MIT), Copyright (c) 2020 ryo-ma. See NOTICE.md.
import type { Repo } from "../github/parse.ts";

export const RANKS = ["C", "B", "A", "AA", "AAA", "S", "SS", "SSS"] as const;
export type Rank = (typeof RANKS)[number] | "SECRET";

export interface TrophyInputs {
  stars: number;
  commits: number; // last year, restricted included
  followers: number;
  issues: number; // open + closed
  pullRequests: number;
  ownedReposTotal: number; // forks included
  reviews: number;
  organizations: number;
  accountCreatedAt: string;
  repos: Repo[]; // owned non-fork, for earliest date and languages
  now: Date;
}

export interface Trophy {
  id: string; // "Commits", "MultiLanguage", …
  rank: Rank;
  title: string;
}

interface Ladder {
  id: string;
  thresholds: number[]; // C … SSS
  titles: string[]; // C … SSS
  score: (s: Scores) => number;
}

interface Scores extends TrophyInputs {
  experience: number;
  durationYears: number;
  earliest: Date;
  languageCount: number;
}

const LADDERS: Ladder[] = [
  {
    id: "Stars",
    thresholds: [1, 10, 30, 50, 100, 200, 700, 2000],
    titles: ["First Star", "Middle Star", "You are a Star", "High Star", "Super Star", "Stargazer", "High Stargazer", "Super Stargazer"],
    score: (s) => s.stars,
  },
  {
    id: "Commits",
    thresholds: [1, 10, 100, 200, 500, 1000, 2000, 4000],
    titles: ["First Commit", "Middle Committer", "High Committer", "Hyper Committer", "Ultra Committer", "Super Committer", "Deep Committer", "God Committer"],
    score: (s) => s.commits,
  },
  {
    id: "Followers",
    thresholds: [1, 10, 20, 50, 100, 200, 400, 1000],
    titles: ["First Friend", "Many Friends", "Dynamic User", "Active User", "Famous User", "Hyper Celebrity", "Ultra Celebrity", "Super Celebrity"],
    score: (s) => s.followers,
  },
  {
    id: "Issues",
    thresholds: [1, 10, 20, 50, 100, 200, 500, 1000],
    titles: ["First Issue", "Middle Issuer", "High Issuer", "Hyper Issuer", "Ultra Issuer", "Super Issuer", "Deep Issuer", "God Issuer"],
    score: (s) => s.issues,
  },
  {
    id: "PullRequest",
    thresholds: [1, 10, 20, 50, 100, 200, 500, 1000],
    titles: ["First Pull", "Middle Puller", "High Puller", "Hyper Puller", "Ultra Puller", "Super Puller", "Deep Puller", "God Puller"],
    score: (s) => s.pullRequests,
  },
  {
    id: "Repositories",
    thresholds: [1, 10, 20, 30, 35, 40, 45, 50],
    titles: ["First Repository", "Middle Repo Creator", "High Repo Creator", "Hyper Repo Creator", "Ultra Repo Creator", "Super Repo Creator", "Deep Repo Creator", "God Repo Creator"],
    score: (s) => s.ownedReposTotal,
  },
  {
    id: "Reviews",
    thresholds: [1, 3, 8, 20, 30, 45, 57, 70],
    titles: ["New Reviewer", "Intermediate Reviewer", "Active Reviewer", "Hyper Reviewer", "Ultra Reviewer", "Super Reviewer", "Deep Reviewer", "God Reviewer"],
    score: (s) => s.reviews,
  },
  {
    id: "Experience",
    thresholds: [2, 6, 11, 18, 28, 40, 55, 70],
    titles: ["Newbie", "Junior Dev", "Intermediate Dev", "Experienced Dev", "Expert Dev", "Master Dev", "Grandmaster", "Seasoned Veteran"],
    score: (s) => s.experience,
  },
];

interface Secret {
  id: string;
  title: string;
  earned: (s: Scores, ranked: Map<string, Rank | null>) => boolean;
}

const SUPER_RANKS = new Set<Rank>(["S", "SS", "SSS"]);
const ALL_SUPER_IDS = ["Stars", "Commits", "Followers", "Issues", "PullRequest", "Repositories", "Reviews"];

const SECRETS: Secret[] = [
  { id: "MultiLanguage", title: "Rainbow Lang User", earned: (s) => s.languageCount >= 10 },
  { id: "LongTimeUser", title: "Village Elder", earned: (s) => s.durationYears >= 10 },
  {
    id: "AllSuperRank",
    title: "S Rank Hacker",
    earned: (_, ranked) => ALL_SUPER_IDS.every((id) => SUPER_RANKS.has(ranked.get(id) ?? "C")),
  },
  { id: "AncientUser", title: "Ancient User", earned: (s) => s.earliest.getUTCFullYear() <= 2010 },
  { id: "OGUser", title: "OG User", earned: (s) => s.earliest.getUTCFullYear() <= 2008 },
  { id: "Joined2020", title: "Everything started...", earned: (s) => s.earliest.getUTCFullYear() === 2020 },
  { id: "Organizations", title: "Jack of all Trades", earned: (s) => s.organizations >= 3 },
];

/** Fixed display order (SPEC 6.5): secrets first, then ranked in this order, never sorted by rank. */
const DISPLAY_ORDER = [
  "MultiLanguage", "LongTimeUser", "AllSuperRank", "AncientUser", "OGUser", "Joined2020", "Organizations",
  "Commits", "PullRequest", "Issues", "Repositories", "Experience", "Reviews", "Stars", "Followers",
];

/** Distinct languages across the top 50 repos by stars, top 2 languages each. */
function countTopLanguages(repos: Repo[]): number {
  const top = [...repos].sort((a, b) => b.stars - a.stars).slice(0, 50);
  const names = new Set<string>();
  for (const r of top) for (const l of r.languages.slice(0, 2)) names.add(l.name);
  return names.size;
}

function rankFor(score: number, thresholds: number[]): number {
  let idx = -1;
  thresholds.forEach((t, i) => {
    if (score >= t) idx = i;
  });
  return idx;
}

export function computeTrophies(input: TrophyInputs): Trophy[] {
  const repoDates = input.repos.map((r) => new Date(r.createdAt).getTime());
  const earliest = new Date(Math.min(new Date(input.accountCreatedAt).getTime(), ...repoDates));
  const duration = input.now.getTime() - earliest.getTime();
  const scores: Scores = {
    ...input,
    earliest,
    experience: Math.floor(duration / 86_400_000 / 100),
    durationYears: new Date(duration).getUTCFullYear() - 1970, // whole years, as in the original
    languageCount: countTopLanguages(input.repos),
  };

  const earned = new Map<string, Trophy>();
  const ranked = new Map<string, Rank | null>();
  for (const ladder of LADDERS) {
    const i = rankFor(ladder.score(scores), ladder.thresholds);
    const rank = i >= 0 ? RANKS[i]! : null;
    ranked.set(ladder.id, rank);
    if (rank) earned.set(ladder.id, { id: ladder.id, rank, title: ladder.titles[i]! });
  }
  for (const secret of SECRETS) {
    if (secret.earned(scores, ranked)) earned.set(secret.id, { id: secret.id, rank: "SECRET", title: secret.title });
  }

  return DISPLAY_ORDER.flatMap((id) => earned.get(id) ?? []);
}
