import { fetchAchievements } from './achievements.js'
import {
  createGraph,
  createRest,
  fetchCommitDetail,
  type ChangedFile,
  fetchCommits,
  fetchExternal,
  fetchOwnRepos,
  fetchProfile,
  fetchStars,
  fetchTrail,
  isPublicMember,
  pooled,
  type Rest,
} from './github.js'
import { buildWrapped } from './insights.js'
import { isWrittenCode } from './languages.js'
import { sampleOffsets, spread } from './offsets.js'
import type { Commit, OrgActivity, RepoActivity, Wrapped } from './types.js'

const HALF_DAY = 12 * 3_600_000
const OFFSET_SAMPLES = 40
const PARALLEL_REPOS = 6
/** Most repositories read in private mode; members of big organisations can reach thousands. */
const LISTED_REPOS = 300
/** Commits per repository whose files are read to tell its languages apart. */
const FILE_SAMPLES = 5
/** Most commit-file reads per story, spent on the busiest repositories first; the rest use their byte share. */
const FILE_BUDGET = 150
/**
 * Stop starting new repository reads after this long, so a huge account still finishes inside the 300 s function
 * limit (vercel.json). Repositories not started are counted in `coverage.skipped` (saved, not shown on a slide yet).
 */
const READ_BUDGET_MS = 150_000
/** A commit this big (lines added plus removed) is re-read file by file so lockfiles and generated code drop out. */
const BIG_COMMIT = 500
/** Most big commits re-read per story, largest first; smaller ones beyond it keep GitHub's total. */
const LINE_CHECKS = 250

type Detail = (commit: Commit) => Promise<ChangedFile[] | null>

/** Reads each commit's files once, whether languages or line counts asked first. */
const detailReader = (rest: Rest): Detail => {
  const seen = new Map<string, Promise<ChangedFile[] | null>>()
  return (commit) => {
    const key = `${commit.repo}@${commit.sha}`
    const known = seen.get(key) ?? fetchCommitDetail(rest, commit.repo, commit.sha).catch(() => null)
    seen.set(key, known)
    return known
  }
}

/**
 * GitHub's per-commit totals count every file, so one lockfile update adds thousands of lines. The biggest commits are
 * re-read and only lines in written code are kept (see `isWrittenCode`). A commit that cannot be read keeps its total.
 */
export const countWrittenLines = async (detail: Detail, commits: Commit[], repos: RepoActivity[]): Promise<Commit[]> => {
  const languages = new Map(repos.map((repo) => [repo.name, new Set(repo.languages.map((language) => language.name))]))
  const big = commits
    .filter((commit) => !commit.merge && commit.additions + commit.deletions > BIG_COMMIT)
    .sort((a, b) => b.additions + b.deletions - (a.additions + a.deletions))
    .slice(0, LINE_CHECKS)
  const files = await pooled(big, PARALLEL_REPOS, detail)
  const recounted = new Map<string, { additions: number; deletions: number }>()
  big.forEach((commit, index) => {
    const found = files[index]
    if (!found) return
    const known = languages.get(commit.repo) ?? new Set<string>()
    const written = found.filter((file) => isWrittenCode(file.filename, known))
    recounted.set(commit.sha, {
      additions: written.reduce((sum, file) => sum + file.additions, 0),
      deletions: written.reduce((sum, file) => sum + file.deletions, 0),
    })
  })
  return commits.map((commit) => ({ ...commit, ...recounted.get(commit.sha) }))
}

export type Options = { private?: boolean }

/** A fork carries the same commits as its upstream: keep each SHA once, in the first list it appears in (public repos come first). */
export const onceEach = (lists: Commit[][]): Commit[][] => {
  const counted = new Set<string>()
  return lists.map((list) =>
    list.filter((commit) => {
      if (counted.has(commit.sha)) return false
      counted.add(commit.sha)
      return true
    }),
  )
}

export type Generated = { wrapped: Wrapped; commits: number; repos: number; samples: number; skipped: number }

const sampleFiles = async (detail: Detail, commits: Commit[]): Promise<Record<string, string[]>> => {
  const byRepo = new Map<string, Commit[]>()
  for (const commit of commits) if (!commit.merge) byRepo.set(commit.repo, [...(byRepo.get(commit.repo) ?? []), commit])
  const busiest = [...byRepo.values()].sort((a, b) => b.length - a.length)
  const picks = busiest.flatMap((list) => spread(list, FILE_SAMPLES)).slice(0, FILE_BUDGET)
  const found = (await pooled(picks, PARALLEL_REPOS, detail)).map((list) => list?.map((file) => file.filename) ?? null)
  const files: Record<string, string[]> = {}
  picks.forEach((commit, index) => {
    files[commit.repo] = [...(files[commit.repo] ?? []), ...(found[index] ?? [])]
  })
  return files
}

/**
 * Adds organisations met through private repositories, but only those whose membership the person already shows
 * publicly: a public story must not reveal a membership they chose to hide.
 */
export const withPrivateOrgs = async (rest: Rest, login: string, known: OrgActivity[], repos: RepoActivity[], commits: Commit[]): Promise<OrgActivity[]> => {
  const owners = new Map(repos.filter((repo) => repo.private && repo.owner.organization).map((repo) => [repo.name, repo.owner]))
  const counts = new Map<string, { avatarUrl: string; commits: number }>()
  for (const commit of commits) {
    const owner = owners.get(commit.repo)
    if (!owner || commit.merge) continue
    counts.set(owner.login, { avatarUrl: owner.avatarUrl, commits: (counts.get(owner.login)?.commits ?? 0) + 1 })
  }
  const names = [...counts.keys()]
  const shown = await pooled(names, PARALLEL_REPOS, (org) => isPublicMember(rest, org, login).catch(() => false))
  const orgs = new Map(known.map((org) => [org.name, { ...org }]))
  names.forEach((name, index) => {
    const found = counts.get(name)
    if (!shown[index] || !found) return
    const org = orgs.get(name) ?? { name, avatarUrl: found.avatarUrl, contributions: 0 }
    orgs.set(name, { ...org, contributions: org.contributions + found.commits })
  })
  return [...orgs.values()].sort((a, b) => b.contributions - a.contributions)
}

export const generateWrapped = async (token: string, login: string, year: number, options: Options = {}): Promise<Generated> => {
  const window = {
    since: new Date(Date.UTC(year, 0, 1) - HALF_DAY).toISOString(),
    until: new Date(Date.UTC(year + 1, 0, 1) + HALF_DAY).toISOString(),
  }
  const everything = options.private === true
  const started = Date.now()
  const graph = createGraph(token)
  const rest = createRest(token)
  // Private mode lists the token owner's repositories, so it can only describe the token owner.
  if (everything && (await viewerLogin(token)).toLowerCase() !== login.toLowerCase()) {
    throw new Error('Private repositories can only be read for your own account')
  }
  const [profile, stars, external, achievements, listed, trail] = await Promise.all([
    fetchProfile(graph, login, year),
    fetchStars(graph, login, year).catch(() => ({ total: 0, gained: 0, top: null })),
    fetchExternal(graph, login, year),
    fetchAchievements(login).catch(() => []),
    everything ? fetchOwnRepos(graph, window.since, LISTED_REPOS) : null,
    everything ? fetchTrail(graph, login, year).catch(() => null) : null,
  ])
  const seen = new Set(profile.repos.map((repo) => repo.name))
  const candidates = [...profile.repos, ...(listed?.repos ?? []).filter((repo) => !seen.has(repo.name))]

  const histories = await pooled(candidates, PARALLEL_REPOS, (repo) =>
    Date.now() - started > READ_BUDGET_MS
      ? Promise.resolve({ commits: [] as Commit[], failed: true })
      : fetchCommits(graph, repo.name, profile.id, window).then(
          (commits) => ({ commits, failed: false }),
          () => ({ commits: [] as Commit[], failed: true }),
        ),
  )
  for (const [index, kept] of onceEach(histories.map((history) => history.commits)).entries()) {
    const history = histories[index]
    if (history) history.commits = kept
  }
  const commits = histories.flatMap((history) => history.commits)
  const repos = candidates.filter((_, index) => (histories[index]?.commits.length ?? 0) > 0)
  const skipped = histories.filter((history) => history.failed).length

  const detail = detailReader(rest)
  const [files, samples, orgs, counted] = await Promise.all([
    sampleFiles(detail, commits),
    sampleOffsets(commits, OFFSET_SAMPLES, everything ? rest : undefined).catch(() => []),
    everything ? withPrivateOrgs(rest, profile.login, profile.orgs, repos, commits) : profile.orgs,
    countWrittenLines(detail, commits, repos),
  ])

  const wrapped = buildWrapped({
    year,
    profile: {
      ...profile,
      repos,
      orgs,
      ...(trail
        ? {
            pullRequests: Math.max(profile.pullRequests, trail.pullRequests),
            issues: Math.max(profile.issues, trail.issues),
            reviews: Math.max(profile.reviews, trail.reviews),
          }
        : {}),
    },
    stars,
    external,
    achievements,
    commits: counted,
    samples,
    files,
    private: everything,
    coverage: {
      repos: repos.length,
      skipped,
      truncated: (listed?.truncated ?? false) || profile.reposCapped === true,
    },
  })
  return { wrapped, commits: commits.length, repos: repos.length, samples: samples.length, skipped }
}

export const viewerLogin = async (token: string): Promise<string> => {
  const { viewer } = await createGraph(token)<{ viewer: { login: string } }>('query { viewer { login } }', {})
  return viewer.login
}
