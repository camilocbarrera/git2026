import type { Commit, External, OrgActivity, Profile, RepoActivity, Stars, Trail } from './types.js'

const API = 'https://api.github.com'
const ENDPOINT = `${API}/graphql`
const PAGE = 100
const RETRIES = 3
const LONGEST_WAIT_SECONDS = 10

export type Graph = <T>(query: string, variables: Record<string, unknown>) => Promise<T>
export type Rest = (path: string, accept?: string) => Promise<Response>

const BY_OWNER = `
  contributions { totalCount }
  repository { isPrivate owner { __typename login avatarUrl(size: 160) } }
`

const LANGUAGES = `languages(first: 10, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name } } }`

const PROFILE = `
  query ($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      id
      login
      name
      avatarUrl(size: 400)
      contributionsCollection(from: $from, to: $to) {
        totalPullRequestContributions
        totalPullRequestReviewContributions
        totalIssueContributions
        totalRepositoryContributions
        restrictedContributionsCount
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount } }
        }
        pullRequestContributionsByRepository(maxRepositories: 100) { ${BY_OWNER} }
        issueContributionsByRepository(maxRepositories: 100) { ${BY_OWNER} }
        pullRequestReviewContributionsByRepository(maxRepositories: 100) { ${BY_OWNER} }
        commitContributionsByRepository(maxRepositories: 100) {
          contributions { totalCount }
          repository {
            nameWithOwner
            isPrivate
            owner { __typename login avatarUrl(size: 160) }
            ${LANGUAGES}
          }
        }
      }
    }
  }
`

const HISTORY = `
  query ($owner: String!, $name: String!, $author: ID!, $since: GitTimestamp!, $until: GitTimestamp!, $after: String) {
    repository(owner: $owner, name: $name) {
      defaultBranchRef {
        target {
          ... on Commit {
            history(first: ${PAGE}, after: $after, since: $since, until: $until, author: { id: $author }) {
              pageInfo { hasNextPage endCursor }
              nodes { oid messageHeadline authoredDate additions deletions parents { totalCount } }
            }
          }
        }
      }
    }
  }
`

const STARGAZERS = `stargazers(first: 100, after: $starsAfter, orderBy: { field: STARRED_AT, direction: DESC }) {
  pageInfo { hasNextPage endCursor }
  edges { starredAt }
}`

const STARS = `
  query ($login: String!, $after: String, $starsAfter: String) {
    user(login: $login) {
      repositories(first: 100, after: $after, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC, orderBy: { field: STARGAZERS, direction: DESC }) {
        pageInfo { hasNextPage endCursor }
        nodes { nameWithOwner stargazerCount ${STARGAZERS} }
      }
    }
  }
`

const MORE_STARS = `
  query ($owner: String!, $name: String!, $starsAfter: String) {
    repository(owner: $owner, name: $name) { ${STARGAZERS} }
  }
`

const OWN_REPOS = `
  query ($after: String) {
    viewer {
      repositories(
        first: 100
        after: $after
        affiliations: [OWNER, COLLABORATOR, ORGANIZATION_MEMBER]
        ownerAffiliations: [OWNER, COLLABORATOR, ORGANIZATION_MEMBER]
        orderBy: { field: PUSHED_AT, direction: DESC }
      ) {
        pageInfo { hasNextPage endCursor }
        nodes { nameWithOwner isPrivate pushedAt owner { __typename login avatarUrl(size: 160) } ${LANGUAGES} }
      }
    }
  }
`

const TRAIL = `
  query ($pulls: String!, $issues: String!, $reviews: String!) {
    pulls: search(query: $pulls, type: ISSUE, first: 1) { issueCount }
    issues: search(query: $issues, type: ISSUE, first: 1) { issueCount }
    reviews: search(query: $reviews, type: ISSUE, first: 1) { issueCount }
  }
`

const MERGED = `
  query ($search: String!, $after: String) {
    search(query: $search, type: ISSUE, first: 100, after: $after) {
      pageInfo { hasNextPage endCursor }
      nodes {
        ... on PullRequest {
          authorAssociation
          repository { nameWithOwner stargazerCount owner { avatarUrl(size: 400) } }
        }
      }
    }
  }
`

const OUTSIDER = new Set(['CONTRIBUTOR', 'FIRST_TIME_CONTRIBUTOR', 'FIRST_TIMER', 'NONE'])
/** GitHub search never returns more than 1,000 results. */
const MERGED_PAGES = 10
const STAR_REPO_PAGES = 10
const STAR_PAGES_PER_REPO = 50

type MergedData = {
  search: {
    pageInfo: { hasNextPage: boolean; endCursor: string | null }
    nodes: {
      authorAssociation?: string
      repository?: { nameWithOwner: string; stargazerCount: number; owner: { avatarUrl: string } }
    }[]
  }
}

type PageInfo = { hasNextPage: boolean; endCursor: string | null }

type Stargazers = { pageInfo: PageInfo; edges: { starredAt: string }[] }

type StarRepo = { nameWithOwner: string; stargazerCount: number; stargazers: Stargazers }

type StarsData = { user: { repositories: { pageInfo: PageInfo; nodes: StarRepo[] } } | null }

type Owner = { __typename: string; login: string; avatarUrl: string }

type Languages = { edges: { size: number; node: { name: string } }[] } | null

type OwnReposData = {
  viewer: {
    repositories: {
      pageInfo: PageInfo
      nodes: { nameWithOwner: string; isPrivate: boolean; pushedAt: string | null; owner: Owner; languages: Languages }[]
    }
  }
}

type Owned = {
  contributions: { totalCount: number }
  repository: { isPrivate: boolean; owner: Owner }
}

type ProfileData = {
  user: {
    id: string
    login: string
    name: string | null
    avatarUrl: string
    contributionsCollection: {
      totalPullRequestContributions: number
      totalPullRequestReviewContributions: number
      totalIssueContributions: number
      totalRepositoryContributions: number
      restrictedContributionsCount: number
      contributionCalendar: {
        totalContributions: number
        weeks: { contributionDays: { date: string; contributionCount: number }[] }[]
      }
      pullRequestContributionsByRepository: Owned[]
      issueContributionsByRepository: Owned[]
      pullRequestReviewContributionsByRepository: Owned[]
      commitContributionsByRepository: {
        contributions: { totalCount: number }
        repository: { nameWithOwner: string; isPrivate: boolean; owner: Owner; languages: Languages }
      }[]
    }
  } | null
}

type HistoryData = {
  repository: {
    defaultBranchRef: {
      target: {
        history?: {
          pageInfo: { hasNextPage: boolean; endCursor: string | null }
          nodes: {
            oid: string
            messageHeadline: string
            authoredDate: string
            additions: number
            deletions: number
            parents: { totalCount: number }
          }[]
        }
      }
    } | null
  } | null
}

export type Window = { since: string; until: string }

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Retries only what GitHub marks as temporary: 5xx, 429, and the secondary rate limit (403 with retry-after). */
const retrying = async (url: string, init: RequestInit): Promise<Response> => {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, init)
    const wait = response.headers.get('retry-after')
    const temporary = response.status >= 500 || response.status === 429 || (response.status === 403 && wait !== null)
    if (!temporary || attempt >= RETRIES) return response
    await pause(Math.min(LONGEST_WAIT_SECONDS, Number(wait) || 2 ** attempt) * 1000)
  }
}

export const createGraph =
  (token: string): Graph =>
  async <T>(query: string, variables: Record<string, unknown>) => {
    const response = await retrying(ENDPOINT, {
      method: 'POST',
      headers: { authorization: `bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'gitwrapped' },
      body: JSON.stringify({ query, variables }),
    })
    const payload = (await response.json()) as { data?: T; errors?: { message: string }[] }
    if (!response.ok || !payload.data) {
      throw new Error(payload.errors?.map((error) => error.message).join('; ') ?? `GitHub ${response.status}`)
    }
    // Partial data is still usable (a restricted org hides one field, not the year); callers check for the nulls.
    if (payload.errors?.length) console.warn(`GitHub returned ${payload.errors.length} partial error(s)`)
    return payload.data
  }

export const createRest =
  (token: string): Rest =>
  (path: string, accept = 'application/vnd.github+json') =>
    retrying(`${API}${path}`, { headers: { authorization: `bearer ${token}`, accept, 'user-agent': 'gitwrapped' } })

const rankOrgs = (entries: Owned[]): OrgActivity[] => {
  const orgs = new Map<string, OrgActivity>()
  for (const { contributions, repository } of entries) {
    const { owner } = repository
    if (repository.isPrivate || owner.__typename !== 'Organization') continue
    const known = orgs.get(owner.login) ?? { name: owner.login, avatarUrl: owner.avatarUrl, contributions: 0 }
    orgs.set(owner.login, { ...known, contributions: known.contributions + contributions.totalCount })
  }
  return [...orgs.values()].sort((a, b) => b.contributions - a.contributions)
}

export const fetchProfile = async (graph: Graph, login: string, year: number): Promise<Profile> => {
  const from = new Date(Date.UTC(year, 0, 1)).toISOString()
  const to = new Date(Date.UTC(year + 1, 0, 1) - 1000).toISOString()
  const today = new Date().toISOString().slice(0, 10)
  const { user } = await graph<ProfileData>(PROFILE, { login, from, to })
  if (!user) throw new Error(`No GitHub user named ${login}`)
  const activity = user.contributionsCollection
  return {
    id: user.id,
    login: user.login,
    name: user.name ?? user.login,
    avatarUrl: user.avatarUrl,
    pullRequests: activity.totalPullRequestContributions,
    reviews: activity.totalPullRequestReviewContributions,
    issues: activity.totalIssueContributions,
    newRepos: activity.totalRepositoryContributions,
    contributions: activity.contributionCalendar.totalContributions,
    privateContributions: activity.restrictedContributionsCount,
    days: activity.contributionCalendar.weeks
      .flatMap((week) => week.contributionDays)
      .filter((day) => day.date.startsWith(`${year}-`) && day.date <= today)
      .map((day) => day.contributionCount),
    orgs: rankOrgs([
      ...activity.commitContributionsByRepository,
      ...activity.pullRequestContributionsByRepository,
      ...activity.issueContributionsByRepository,
      ...activity.pullRequestReviewContributionsByRepository,
    ]),
    repos: activity.commitContributionsByRepository
      .filter((entry) => !entry.repository.isPrivate)
      .map((entry) => toRepo(entry.repository)),
    reposCapped: activity.commitContributionsByRepository.length >= CONTRIBUTED_REPOS_CAP,
  }
}

/** GitHub caps `commitContributionsByRepository` at this many repositories. */
export const CONTRIBUTED_REPOS_CAP = 100

const toRepo = (repository: { nameWithOwner: string; isPrivate: boolean; owner: Owner; languages: Languages }): RepoActivity => ({
  name: repository.nameWithOwner,
  private: repository.isPrivate,
  owner: {
    login: repository.owner.login,
    avatarUrl: repository.owner.avatarUrl,
    organization: repository.owner.__typename === 'Organization',
  },
  languages: (repository.languages?.edges ?? []).map((edge) => ({ name: edge.node.name, size: edge.size })),
})

/**
 * Every repository the token's owner can push to that saw a push since `since`, private ones included.
 * Needs a token with the `repo` scope. Stops at `limit` repositories and says so.
 */
export const fetchOwnRepos = async (graph: Graph, since: string, limit: number): Promise<{ repos: RepoActivity[]; truncated: boolean }> => {
  const repos: RepoActivity[] = []
  let after: string | null = null
  for (;;) {
    const data: OwnReposData = await graph<OwnReposData>(OWN_REPOS, { after })
    const { nodes, pageInfo } = data.viewer.repositories
    for (const node of nodes) {
      if (!node.pushedAt || node.pushedAt < since) return { repos, truncated: false }
      if (repos.length === limit) return { repos, truncated: true }
      repos.push(toRepo(node))
    }
    after = pageInfo.hasNextPage ? pageInfo.endCursor : null
    if (!after) return { repos, truncated: false }
  }
}

/**
 * Pull requests, issues and reviews counted with search, which (unlike the contribution collection) sees private
 * repositories when the token may. Reviews are pull requests by others that you reviewed and that were opened this year.
 */
export const fetchTrail = async (graph: Graph, login: string, year: number): Promise<Trail> => {
  const range = `created:${year}-01-01..${year}-12-31`
  const data = await graph<Record<'pulls' | 'issues' | 'reviews', { issueCount: number }>>(TRAIL, {
    pulls: `is:pr author:${login} ${range}`,
    issues: `is:issue author:${login} ${range}`,
    reviews: `is:pr reviewed-by:${login} -author:${login} ${range}`,
  })
  return { pullRequests: data.pulls.issueCount, issues: data.issues.issueCount, reviews: data.reviews.issueCount }
}

/** True only when the person shows their membership of `org` publicly. */
export const isPublicMember = async (rest: Rest, org: string, login: string): Promise<boolean> =>
  (await rest(`/orgs/${encodeURIComponent(org)}/public_members/${encodeURIComponent(login)}`)).status === 204

export type ChangedFile = { filename: string; additions: number; deletions: number }

/**
 * Files touched by one commit with their line counts, or null when the commit cannot be read.
 * GitHub lists at most 300 files here, so a larger commit is only partly seen.
 */
export const fetchCommitDetail = async (rest: Rest, repo: string, sha: string): Promise<ChangedFile[] | null> => {
  const response = await rest(`/repos/${repo}/commits/${sha}`)
  if (!response.ok) return null
  const { files } = (await response.json()) as { files?: ChangedFile[] }
  return (files ?? []).map(({ filename, additions, deletions }) => ({ filename, additions, deletions }))
}

const inYear = (edges: { starredAt: string }[], year: number) => edges.filter((edge) => edge.starredAt.startsWith(`${year}-`)).length

/** Newest first, so keep paging while the oldest star on the page is still from `year` or later. */
const reachesBack = (stargazers: Stargazers, year: number) => {
  const oldest = stargazers.edges.at(-1)?.starredAt
  return stargazers.pageInfo.hasNextPage && oldest !== undefined && oldest.slice(0, 4) >= String(year)
}

const starsGained = async (graph: Graph, repo: string, first: Stargazers, year: number): Promise<number> => {
  const [owner, name] = repo.split('/')
  let page = first
  let gained = inYear(page.edges, year)
  for (let fetched = 1; fetched < STAR_PAGES_PER_REPO && reachesBack(page, year); fetched++) {
    const data = await graph<{ repository: { stargazers: Stargazers } | null }>(MORE_STARS, {
      owner,
      name,
      starsAfter: page.pageInfo.endCursor,
    }).catch(() => null)
    if (!data?.repository) break
    page = data.repository.stargazers
    gained += inYear(page.edges, year)
  }
  return gained
}

export const fetchStars = async (graph: Graph, login: string, year: number): Promise<Stars> => {
  const repos: StarRepo[] = []
  let after: string | null = null
  for (let page = 0; page < STAR_REPO_PAGES; page++) {
    const data: StarsData = await graph<StarsData>(STARS, { login, after, starsAfter: null })
    const found = data.user?.repositories
    if (!found) break
    repos.push(...found.nodes.filter((repo) => repo.stargazerCount > 0))
    const last = found.nodes.at(-1)
    after = found.pageInfo.hasNextPage && last && last.stargazerCount > 0 ? found.pageInfo.endCursor : null
    if (!after) break
  }
  const gained = await pooled(repos, 4, (repo) => starsGained(graph, repo.nameWithOwner, repo.stargazers, year))
  const [first] = repos
  return {
    total: repos.reduce((sum, repo) => sum + repo.stargazerCount, 0),
    gained: gained.reduce((sum, count) => sum + count, 0),
    top: first ? { name: first.nameWithOwner, stars: first.stargazerCount } : null,
  }
}

export const fetchExternal = async (graph: Graph, login: string, year: number): Promise<External> => {
  const search = `is:pr is:public is:merged author:${login} merged:${year}-01-01..${year}-12-31`
  const repos = new Map<string, NonNullable<External['top']>>()
  let after: string | null = null
  for (let page = 0; page < MERGED_PAGES; page++) {
    const data: MergedData = await graph<MergedData>(MERGED, { search, after })
    for (const { authorAssociation, repository } of data.search.nodes) {
      if (!repository || !authorAssociation || !OUTSIDER.has(authorAssociation)) continue
      const known = repos.get(repository.nameWithOwner)
      repos.set(repository.nameWithOwner, {
        name: repository.nameWithOwner,
        stars: repository.stargazerCount,
        avatarUrl: repository.owner.avatarUrl,
        pulls: (known?.pulls ?? 0) + 1,
      })
    }
    after = data.search.pageInfo.hasNextPage ? data.search.pageInfo.endCursor : null
    if (!after) break
  }
  const ranked = [...repos.values()].sort((a, b) => b.stars - a.stars)
  return {
    pulls: ranked.reduce((sum, repo) => sum + repo.pulls, 0),
    repos: ranked.length,
    top: ranked[0] ?? null,
  }
}

export const fetchCommits = async (graph: Graph, repo: string, author: string, window: Window): Promise<Commit[]> => {
  const [owner, name] = repo.split('/')
  const commits: Commit[] = []
  let after: string | null = null
  do {
    const data: HistoryData = await graph<HistoryData>(HISTORY, { owner, name, author, after, ...window })
    if (!data.repository) throw new Error(`Cannot read ${repo}`)
    const history = data.repository.defaultBranchRef?.target.history
    if (!history) break
    for (const node of history.nodes) {
      commits.push({
        repo,
        sha: node.oid,
        message: node.messageHeadline,
        at: Date.parse(node.authoredDate),
        additions: node.additions,
        deletions: node.deletions,
        merge: node.parents.totalCount > 1,
      })
    }
    after = history.pageInfo.hasNextPage ? history.pageInfo.endCursor : null
  } while (after)
  return commits
}

export const pooled = async <T, R>(items: T[], size: number, task: (item: T) => Promise<R>): Promise<R[]> => {
  const results = new Array<R>(items.length)
  let cursor = 0
  const worker = async () => {
    while (cursor < items.length) {
      const index = cursor++
      results[index] = await task(items[index] as T)
    }
  }
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, worker))
  return results
}
