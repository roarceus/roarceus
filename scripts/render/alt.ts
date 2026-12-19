// Alt text for each README slice, built from the data so screen readers get the content and key numbers.
import type { Config } from "../config.ts";
import type { Stats } from "../compute/index.ts";
import { formatThousands } from "../compute/format.ts";
import { aboutLink, aboutRowPlain } from "./panels/controlPlane.ts";

export function headerAlt(config: Config): string {
  return `${config.greeting}. ${config.tagline}`;
}

export function controlPlaneAlt(config: Config): string {
  const link = aboutLink(config);
  const a = config.about;
  const parts = [a.headline.replace(/[.!?]$/, ""), ...(a.status ? [a.status] : []), a.rows.map(aboutRowPlain).join("; ")];
  return `About: ${parts.join(". ")}.${link ? ` Opens ${link.text}.` : ""}`;
}

export function racksAlt(config: Config): string {
  return `${config.racks.length} worker nodes of skills: ` + config.racks.map((r) => `${r.name} (${r.pods.join(", ")})`).join("; ") + ".";
}

export function featuredAlt(config: Config): string {
  const f = config.featured;
  return `Featured project: ${f.name}. ${f.description} Opens ${f.url}.`;
}

export function metricsAlt(s: Stats): string {
  const t = s.totals;
  return (
    `${formatThousands(t.contributions)} contributions, ${s.streaks.current.length}-day streak (longest ${s.streaks.longest.length}), ` +
    `${formatThousands(t.commits)} commits in the last year, ${formatThousands(t.pullRequests)} pull requests, ` +
    `${formatThousands(t.issues)} issues, ${formatThousands(t.stars)} stars, contributed to ${formatThousands(t.contributedTo)} other people's repositories, grade ${s.grade.level}. ` +
    `Contributions per day over the last 30 days; ${s.streakCaption}.`
  );
}

export function languagesAlt(s: Stats): string {
  const langs = s.languages.map((l) => `${l.name} ${l.percent.toFixed(1)}%`).join(", ");
  const trophies = s.trophies.map((x) => `${x.title} (${x.rank})`).join(", ");
  return `Top languages: ${langs || "none"}. Trophies: ${trophies || "none yet"}.`;
}
