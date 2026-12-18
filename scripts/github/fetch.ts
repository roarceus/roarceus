import type { GraphQL } from "./client.ts";
import { USER_QUERY, REPOS_QUERY, calendarQuery } from "./queries.ts";

/**
 * The raw GraphQL responses for one run. This exact shape is what `--record` writes to
 * fixtures/github.json, so tests and preview replay a real run with no network.
 */
export interface RawResponses {
  recordedAt: string; // ISO instant of the run; "today" is derived from this plus timezone
  timezone: string;
  username: string;
  user: unknown;
  repoPages: unknown[];
  calendar: Record<string, unknown>; // y<year> → contributionsCollection
}

const YEARS_PER_CALENDAR_QUERY = 4;

export async function fetchRaw(
  graphql: GraphQL,
  username: string,
  timezone: string,
  now = new Date(),
): Promise<RawResponses> {
  const user = await graphql<{ user: { createdAt?: string } | null }>(USER_QUERY, { login: username });
  if (!user.user) throw new Error(`GitHub user "${username}" not found`);
  const createdAt = user.user.createdAt;
  if (!createdAt) throw new Error("user.createdAt missing from GitHub response");

  const repoPages: unknown[] = [];
  let after: string | null = null;
  for (let page = 0; page < 50; page++) {
    type Page = {
      user: { repositories: { pageInfo: { hasNextPage: boolean; endCursor: string | null } } } | null;
    };
    const res: Page = await graphql<Page>(REPOS_QUERY, { login: username, after });
    repoPages.push(res);
    const info = res.user?.repositories?.pageInfo;
    if (!info?.hasNextPage) break;
    after = info.endCursor;
  }

  // One range per calendar year, from the account's creation year up to now.
  const firstYear = new Date(createdAt).getUTCFullYear();
  const lastYear = now.getUTCFullYear();
  const ranges: Array<[number, string, string]> = [];
  for (let y = firstYear; y <= lastYear; y++) {
    const to = y === lastYear ? now.toISOString() : `${y}-12-31T23:59:59Z`;
    ranges.push([y, `${y}-01-01T00:00:00Z`, to]);
  }
  const calendar: Record<string, unknown> = {};
  for (let i = 0; i < ranges.length; i += YEARS_PER_CALENDAR_QUERY) {
    const chunk = ranges.slice(i, i + YEARS_PER_CALENDAR_QUERY);
    const res = await graphql<{ user: Record<string, unknown> | null }>(calendarQuery(chunk), { login: username });
    if (!res.user) throw new Error("calendar query returned no user");
    Object.assign(calendar, res.user);
  }

  return { recordedAt: now.toISOString(), timezone, username, user, repoPages, calendar };
}

/**
 * Copy of the responses that is safe to commit: names of private repos are replaced,
 * since the profile repo is public. Names are not used by any computation.
 */
export function redactForFixture(raw: RawResponses): RawResponses {
  const copy = structuredClone(raw);
  let n = 0;
  for (const page of copy.repoPages as Array<{ user?: { repositories?: { nodes?: Array<Record<string, unknown>> } } }>) {
    for (const repo of page.user?.repositories?.nodes ?? []) {
      if (repo.isPrivate) repo.name = `private-repo-${++n}`;
    }
  }
  return copy;
}
