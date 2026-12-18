import type { GitHubData } from "./github/parse.ts";
import type { Stats } from "./compute/index.ts";

/** Human-readable dump of the computed panel values. */
export function summarizeStats(s: Stats): string {
  return [
    `metrics           ${s.metrics.map((m) => `${m.label} ${m.value}`).join(" · ")}`,
    `streaks           ${s.streakCaption}`,
    `languages         ${s.languages.map((l) => `${l.name.toLowerCase()} ${l.percent.toFixed(1)}%`).join(", ")}`,
    `trophies          ${s.trophies.map((t) => `${t.id} ${t.rank}`).join(", ")}`,
    `hpa (30d)         max ${s.hpa.max}: ${s.hpa.days.map((d) => d.count).join(" ")}`,
  ].join("\n");
}

/** Human-readable dump of the fetched data, for checking a run by eye. */
export function summarize(d: GitHubData): string {
  const totalContrib = d.years.reduce((s, y) => s + y.total, 0);
  const stars = d.repos.reduce((s, r) => s + r.stars, 0);
  const last = d.days.slice(-7).map((x) => `${x.date.slice(5)}:${x.count}`).join(" ");
  return [
    `user              ${d.login} (created ${d.createdAt.slice(0, 10)})`,
    `today             ${d.today}`,
    `followers         ${d.followers}`,
    `organizations     ${d.organizations}`,
    `pull requests     ${d.pullRequests}`,
    `issues            ${d.openIssues} open + ${d.closedIssues} closed`,
    `contributed to    ${d.contributedTo}`,
    `commits (1y)      ${d.commitsLastYear} public + ${d.restrictedLastYear} restricted`,
    `reviews (1y)      ${d.reviewsLastYear}`,
    `owned repos       ${d.repos.length} non-fork, ${d.ownedReposTotal} incl. forks`,
    `stars             ${stars}`,
    `contributions     ${totalContrib} over ${d.years.length} years (${d.years.map((y) => `${y.year}:${y.total}`).join(", ")})`,
    `calendar          ${d.days.length} days, ${d.days[0]?.date} → ${d.days.at(-1)?.date}`,
    `last 7 days       ${last}`,
  ].join("\n");
}
