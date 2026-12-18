import type { Config } from "../config.ts";
import type { Stats } from "../compute/index.ts";
import { formatThousands } from "../compute/format.ts";

/** Alt text for cluster.svg, built from the data so screen readers get the key numbers. */
export function clusterAlt(config: Config, s: Stats): string {
  const t = s.totals;
  const langs = s.languages
    .slice(0, 4)
    .map((l) => `${l.name} ${Math.round(l.percent)}%`)
    .join(", ");
  const trophies = s.trophies.map((x) => `${x.title} (${x.rank})`).join(", ");
  return (
    `Kubernetes-style cluster map for ${config.username}: ` +
    `${config.racks.length} nodes of skills (${config.racks.map((r) => r.name).join(", ")}); ` +
    `featured ${config.featured.name}; ` +
    `${formatThousands(t.contributions)} contributions, ${s.streaks.current.length}-day streak (longest ${s.streaks.longest.length}), ` +
    `${formatThousands(t.commits)} commits in the last year, ${formatThousands(t.pullRequests)} PRs, ` +
    `${formatThousands(t.issues)} issues, ${formatThousands(t.stars)} stars, grade ${s.grade.level}; ` +
    `top languages ${langs}${s.languages.length > 4 ? "…" : ""}; ` +
    `trophies: ${trophies || "none yet"}.`
  );
}
