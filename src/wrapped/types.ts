export const ARCHETYPES = ['starter', 'finisher', 'night', 'weekender', 'reviewer', 'gardener'] as const

export type ArchetypeId = (typeof ARCHETYPES)[number]

export type Commit = {
  repo: string
  sha: string
  message: string
  at: number
  additions: number
  deletions: number
  merge: boolean
}

export type OffsetSample = { at: number; offset: number }

export type RepoActivity = {
  name: string
  private: boolean
  owner: { login: string; avatarUrl: string; organization: boolean }
  languages: { name: string; size: number }[]
}

export type Stars = { total: number; gained: number; top: { name: string; stars: number } | null }

export type OrgActivity = { name: string; avatarUrl: string; contributions: number }

export type External = {
  pulls: number
  repos: number
  top: { name: string; stars: number; avatarUrl: string; pulls: number } | null
}

export type Achievement = { id: string; name: string; imageUrl: string; tier: number }

export type Profile = {
  id: string
  login: string
  name: string
  avatarUrl: string
  pullRequests: number
  reviews: number
  issues: number
  newRepos: number
  contributions: number
  privateContributions: number
  days: number[]
  orgs: OrgActivity[]
  repos: RepoActivity[]
  /** GitHub returned as many contributed repositories as it ever will, so some may be missing. */
  reposCapped?: boolean
}

export type Trail = { pullRequests: number; reviews: number; issues: number }

/** How much of the year the reader actually saw. `skipped` repos failed to load, `truncated` means a cap was hit. */
export type Coverage = { repos: number; skipped: number; truncated: boolean }

export type Wrapped = {
  year: number
  generatedAt: string
  /** True when the owner chose to include private repositories. Private names, messages and SHAs are never stored. */
  private?: boolean
  coverage?: Coverage
  user: { login: string; name: string; avatarUrl: string }
  totals: {
    contributions: number
    privateShare: number
    commits: number
    repos: number
    newRepos: number
    pullRequests: number
    reviews: number
    issues: number
    additions?: number
    deletions?: number
  }
  /** `repo`, `sha` and `message` are null when the commit lives in a private repository. */
  firstCommit: { repo: string | null; sha: string | null; message: string | null; at: number; offset: number } | null
  calendar: {
    days: number[]
    activeDays: number
    longestStreak: number
    streakStart: number
    bestDay: { index: number; count: number }
  }
  clock: {
    hours: number[]
    peakHour: number
    nightShare: number
    weekendShare: number
  }
  languages: { top: { name: string; share: number }[]; count: number }
  /** `name` is null for a private repository, which is told apart only by its main `language`. */
  topRepos: { name: string | null; commits: number; language?: string | null }[]
  orgs: OrgActivity[]
  stars: Stars
  external: External
  achievements: Achievement[]
  offsets: number[]
  topRepo: { name: string | null; commits: number; share: number } | null
  archetype: { id: ArchetypeId; scores: Record<ArchetypeId, number> }
}
