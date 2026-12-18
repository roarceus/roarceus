// Ported from anuraghazra/github-readme-stats calculateRank (MIT). See NOTICE.md.

export interface GradeInputs {
  commits: number;
  prs: number;
  issues: number;
  reviews: number;
  stars: number;
  followers: number;
}

export interface Grade {
  level: string; // "S" … "C"
  percentile: number; // rank * 100: lower is better
}

const exponentialCdf = (x: number) => 1 - 2 ** -x;
const logNormalCdf = (x: number) => x / (1 + x);

const THRESHOLDS = [1, 12.5, 25, 37.5, 50, 62.5, 75, 87.5, 100];
const LEVELS = ["S", "A+", "A", "A-", "B+", "B", "B-", "C+", "C"];

export function computeGrade(i: GradeInputs): Grade {
  const weighted =
    2 * exponentialCdf(i.commits / 250) +
    3 * exponentialCdf(i.prs / 50) +
    1 * exponentialCdf(i.issues / 25) +
    1 * exponentialCdf(i.reviews / 2) +
    4 * logNormalCdf(i.stars / 50) +
    1 * logNormalCdf(i.followers / 10);
  const rank = 1 - weighted / 12;
  const index = THRESHOLDS.findIndex((t) => rank * 100 <= t);
  return { level: LEVELS[index] ?? "C", percentile: rank * 100 };
}
