// Ported from DenverCoder1/github-readme-streak-stats (MIT). See NOTICE.md.
import type { Day } from "../github/parse.ts";
import { shortDate } from "./format.ts";

export interface Streak {
  length: number;
  start: string | null; // YYYY-MM-DD
  end: string | null;
}

export interface Streaks {
  current: Streak;
  longest: Streak;
}

/**
 * Walks the days in order. A day with contributions extends the current streak and
 * updates the longest one when it is beaten (ties keep the earlier streak). A zero day
 * resets the current streak, except today: an empty today keeps the streak alive.
 */
export function computeStreaks(days: Day[], today: string): Streaks {
  let current: Streak = { length: 0, start: null, end: null };
  let longest: Streak = { length: 0, start: null, end: null };

  for (const { date, count } of days) {
    if (date > today) break;
    if (count > 0) {
      current = {
        length: current.length + 1,
        start: current.length === 0 ? date : current.start,
        end: date,
      };
      if (current.length > longest.length) longest = { ...current };
    } else if (date !== today) {
      current = { length: 0, start: null, end: null };
    }
  }
  return { current, longest };
}

/** "streak nov 24 to dec 18, longest jan 21 to may 31" */
export function streakCaption({ current, longest }: Streaks): string {
  const range = (s: Streak) => (s.start && s.end ? `${shortDate(s.start)} to ${shortDate(s.end)}` : "none");
  const cur = current.length > 0 ? `streak ${range(current)}` : "no current streak";
  return `${cur}, longest ${range(longest)}`;
}
