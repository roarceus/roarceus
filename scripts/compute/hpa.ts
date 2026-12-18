import type { Day } from "../github/parse.ts";
import { addDays } from "../dates.ts";

export interface HpaSeries {
  days: Day[]; // 30 entries, oldest first, the last one is today
  max: number; // scale ceiling, at least 1
}

const WINDOW = 30;

/** The last 30 days of the calendar including today; missing days count as 0. */
export function computeHpa(days: Day[], today: string): HpaSeries {
  const byDate = new Map(days.map((d) => [d.date, d.count]));
  const window: Day[] = [];
  for (let i = WINDOW - 1; i >= 0; i--) {
    const date = addDays(today, -i);
    window.push({ date, count: byDate.get(date) ?? 0 });
  }
  return { days: window, max: Math.max(1, ...window.map((d) => d.count)) };
}
