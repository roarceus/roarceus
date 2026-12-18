const ENDPOINT = "https://api.github.com/graphql";
const MAX_ATTEMPTS = 5;

export class GitHubError extends Error {}

interface GraphQLResponse<T> {
  data?: T;
  errors?: Array<{ type?: string; message: string; path?: unknown[] }>;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** How long to wait before retrying, honouring GitHub's rate-limit headers when present. */
function retryDelay(res: Response | undefined, attempt: number): number {
  const backoff = Math.min(60_000, 2 ** attempt * 1000);
  if (!res) return backoff;
  const retryAfter = res.headers.get("retry-after");
  if (retryAfter && /^\d+$/.test(retryAfter)) return Number(retryAfter) * 1000;
  if (res.headers.get("x-ratelimit-remaining") === "0") {
    const reset = Number(res.headers.get("x-ratelimit-reset"));
    if (reset) {
      const wait = reset * 1000 - Date.now() + 1000;
      // Do not hang a CI run for an hour; fail instead and let the next schedule pick it up.
      if (wait > 5 * 60_000) throw new GitHubError(`GitHub rate limit exhausted until ${new Date(reset * 1000).toISOString()}`);
      return Math.max(wait, backoff);
    }
  }
  return backoff;
}

export function createClient(token: string) {
  return async function graphql<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
    let lastError = "";
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      let res: Response | undefined;
      try {
        res = await fetch(ENDPOINT, {
          method: "POST",
          headers: {
            Authorization: `bearer ${token}`,
            "Content-Type": "application/json",
            "User-Agent": "profile-cluster-generator",
          },
          body: JSON.stringify({ query, variables }),
        });
      } catch (err) {
        lastError = `network error: ${(err as Error).message}`;
        await sleep(retryDelay(undefined, attempt));
        continue;
      }

      if (res.status === 401) {
        throw new GitHubError("GitHub rejected the token (401). Check GH_PROFILE_TOKEN: it may be wrong or expired.");
      }

      const rateLimited = res.status === 429 || (res.status === 403 && /rate limit/i.test(await res.clone().text()));
      if (rateLimited || res.status >= 500) {
        lastError = `HTTP ${res.status}`;
        if (attempt < MAX_ATTEMPTS) await sleep(retryDelay(res, attempt));
        continue;
      }
      if (!res.ok) {
        throw new GitHubError(`GitHub GraphQL returned HTTP ${res.status}: ${(await res.text()).slice(0, 500)}`);
      }

      const body = (await res.json()) as GraphQLResponse<T>;
      if (body.errors?.length) {
        if (body.errors.some((e) => e.type === "RATE_LIMITED")) {
          lastError = "RATE_LIMITED";
          if (attempt < MAX_ATTEMPTS) await sleep(retryDelay(res, attempt));
          continue;
        }
        throw new GitHubError(
          "GitHub GraphQL errors:\n" + body.errors.map((e) => `  - ${e.type ?? "ERROR"}: ${e.message}`).join("\n"),
        );
      }
      if (!body.data) throw new GitHubError("GitHub GraphQL response had no data");
      return body.data;
    }
    throw new GitHubError(`GitHub GraphQL failed after ${MAX_ATTEMPTS} attempts (last: ${lastError})`);
  };
}

export type GraphQL = ReturnType<typeof createClient>;
