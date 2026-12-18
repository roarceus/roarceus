/** 2052 → "2,052" */
export function formatThousands(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

/** github-readme-stats kFormatter: 999 → "999", 1049 → "1k", 1250 → "1.3k". */
export function formatK(n: number): string {
  if (Math.abs(n) <= 999) return String(n);
  return `${Math.sign(n) * parseFloat((Math.abs(n) / 1000).toFixed(1))}k`;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** "2026-11-24" → "nov 24" */
export function shortDate(date: string): string {
  const [, m, d] = date.split("-");
  return `${MONTHS[Number(m) - 1]} ${Number(d)}`;
}
