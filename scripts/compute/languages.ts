// Ported from anuraghazra/github-readme-stats top-langs (MIT). See NOTICE.md.
import type { Repo } from "../github/parse.ts";

export interface LanguageOptions {
  hide: string[];
  size_weight: number;
  count_weight: number;
  count: number;
}

export interface LanguageStat {
  name: string; // as GitHub spells it, e.g. "TypeScript"
  color: string | null;
  bytes: number;
  repos: number;
  score: number;
  percent: number; // share of the kept scores, 0–100
  ofMax: number; // score relative to the top language, 0–1 (bar length in the reference)
}

export function computeLanguages(repos: Repo[], opts: LanguageOptions): LanguageStat[] {
  const hidden = new Set(opts.hide.map((h) => h.toLowerCase()));
  const agg = new Map<string, { name: string; color: string | null; bytes: number; repos: number }>();

  for (const repo of repos) {
    for (const lang of repo.languages) {
      if (hidden.has(lang.name.toLowerCase())) continue;
      const cur = agg.get(lang.name) ?? { name: lang.name, color: lang.color, bytes: 0, repos: 0 };
      cur.bytes += lang.size;
      cur.repos += 1;
      agg.set(lang.name, cur);
    }
  }

  const scored = [...agg.values()]
    .map((l) => ({ ...l, score: l.bytes ** opts.size_weight * l.repos ** opts.count_weight }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, opts.count);

  const total = scored.reduce((s, l) => s + l.score, 0);
  const max = scored[0]?.score ?? 0;
  return scored.map((l) => ({
    ...l,
    percent: total > 0 ? (l.score / total) * 100 : 0,
    ofMax: max > 0 ? l.score / max : 0,
  }));
}
