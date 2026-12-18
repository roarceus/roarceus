// GraphQL queries, see SPEC.md section 5.

export const USER_QUERY = /* GraphQL */ `
  query User($login: String!) {
    rateLimit { cost remaining resetAt }
    user(login: $login) {
      login
      createdAt
      followers { totalCount }
      organizations { totalCount }
      pullRequests { totalCount }
      openIssues: issues(states: OPEN) { totalCount }
      closedIssues: issues(states: CLOSED) { totalCount }
      repositoriesContributedTo(first: 1, contributionTypes: [COMMIT, ISSUE, PULL_REQUEST, REPOSITORY]) {
        totalCount
      }
      contributionsCollection {
        totalCommitContributions
        restrictedContributionsCount
        totalPullRequestReviewContributions
      }
      allOwnedRepos: repositories(ownerAffiliations: OWNER) { totalCount }
    }
  }
`;

export const REPOS_QUERY = /* GraphQL */ `
  query Repos($login: String!, $after: String) {
    user(login: $login) {
      repositories(ownerAffiliations: OWNER, isFork: false, first: 100, after: $after) {
        totalCount
        pageInfo { hasNextPage endCursor }
        nodes {
          name
          isPrivate
          stargazerCount
          createdAt
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges { size node { name color } }
          }
        }
      }
    }
  }
`;

/**
 * One aliased contributionsCollection per calendar year, batched into a single query.
 * `ranges` are [year, fromIso, toIso]; each range is at most one year, as the API requires.
 */
export function calendarQuery(ranges: Array<[number, string, string]>): string {
  const fields = ranges
    .map(
      ([year, from, to]) => `
      y${year}: contributionsCollection(from: "${from}", to: "${to}") {
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount } }
        }
      }`,
    )
    .join("");
  return /* GraphQL */ `
    query Calendar($login: String!) {
      user(login: $login) {${fields}
      }
    }
  `;
}
