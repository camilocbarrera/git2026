import { scoreArchetypes } from './archetypes.js'
import { repoMix } from './languages.js'
import { offsetAt } from './offsets.js'
import type { Achievement, Commit, Coverage, External, OffsetSample, Profile, RepoActivity, Stars, Wrapped } from './types.js'

const MINUTE = 60_000

type Located = Commit & { offset: number; local: Date }

const locate = (commits: Commit[], samples: OffsetSample[]): Located[] =>
  commits.map((commit) => {
    const offset = offsetAt(samples, commit.at)
    return { ...commit, offset, local: new Date(commit.at + offset * MINUTE) }
  })

const share = (part: number, whole: number) => (whole === 0 ? 0 : Number((part / whole).toFixed(4)))

const isNight = (hour: number) => hour >= 22 || hour < 5

const isWeekend = (day: number) => day === 0 || day === 6

const longestRun = (days: number[]) => {
  let best = { length: 0, start: 0 }
  let run = 0
  days.forEach((count, index) => {
    run = count > 0 ? run + 1 : 0
    if (run > best.length) best = { length: run, start: index - run + 1 }
  })
  return best
}

const TOP_LANGUAGES = 5
const TOP_REPOS = 5

/** Each repository's commits, split by the languages of the files those commits touched (see `repoMix`). */
export const rankLanguages = (
  repos: RepoActivity[],
  commits: Map<string, number>,
  files: Record<string, string[]> = {},
): Wrapped['languages'] => {
  const weights = new Map<string, number>()
  for (const repo of repos) {
    const effort = commits.get(repo.name) ?? 0
    if (effort === 0) continue
    for (const [name, part] of repoMix(repo, files[repo.name])) {
      weights.set(name, (weights.get(name) ?? 0) + effort * part)
    }
  }
  const whole = [...weights.values()].reduce((sum, weight) => sum + weight, 0)
  const ranked = [...weights.entries()].sort((a, b) => b[1] - a[1])
  return {
    top: ranked.slice(0, TOP_LANGUAGES).map(([name, weight]) => ({ name, share: share(weight, whole) })),
    count: ranked.length,
  }
}

const summarise = (days: number[]): Wrapped['calendar'] => {
  const count = Math.max(0, ...days)
  const streak = longestRun(days)
  return {
    days,
    activeDays: days.filter((value) => value > 0).length,
    longestStreak: streak.length,
    streakStart: streak.start,
    bestDay: { index: Math.max(0, days.indexOf(count)), count },
  }
}

export const buildWrapped = (input: {
  year: number
  profile: Profile
  stars: Stars
  external: External
  achievements: Achievement[]
  commits: Commit[]
  samples: OffsetSample[]
  /** Paths touched by a sample of commits, per repository. */
  files?: Record<string, string[]>
  /** The owner chose to include private repositories. */
  private?: boolean
  coverage?: Coverage
}): Wrapped => {
  const { year, profile, samples } = input
  const located = locate(input.commits, samples)
    .filter((commit) => commit.local.getUTCFullYear() === year)
    .sort((a, b) => a.at - b.at)
  // Merge commits repeat work that is already counted, so they are left out of every per-commit number.
  const commits = located.filter((commit) => !commit.merge)
  const hidden = new Set(profile.repos.filter((repo) => repo.private).map((repo) => repo.name))
  // A story is public: a private repository is counted but never named, and its commits are never quoted.
  const shown = (repo: string) => (hidden.has(repo) ? null : repo)
  const mainLanguage = (repo: string) => profile.repos.find((known) => known.name === repo)?.languages[0]?.name ?? null

  const hours = Array.from({ length: 24 }, () => 0)
  const perRepo = new Map<string, number>()
  let night = 0
  let weekend = 0
  let additions = 0
  let deletions = 0

  for (const commit of commits) {
    const hour = commit.local.getUTCHours()
    hours[hour] = (hours[hour] ?? 0) + 1
    perRepo.set(commit.repo, (perRepo.get(commit.repo) ?? 0) + 1)
    if (isNight(hour)) night++
    if (isWeekend(commit.local.getUTCDay())) weekend++
    additions += commit.additions
    deletions += commit.deletions
  }

  const total = commits.length
  const ranked = [...perRepo.entries()].sort((a, b) => b[1] - a[1])
  const top = ranked[0]
  const first = commits[0] ?? located[0]
  const clock = {
    hours,
    peakHour: hours.indexOf(Math.max(...hours)),
    nightShare: share(night, total),
    weekendShare: share(weekend, total),
  }
  const calendar = summarise(profile.days)
  const topRepo = top ? { name: shown(top[0]), commits: top[1], share: share(top[1], total) } : null
  const firstHidden = first ? hidden.has(first.repo) : false

  return {
    year,
    generatedAt: new Date().toISOString(),
    private: input.private === true,
    ...(input.coverage ? { coverage: input.coverage } : {}),
    user: { login: profile.login, name: profile.name, avatarUrl: profile.avatarUrl },
    totals: {
      contributions: profile.contributions,
      privateShare: share(profile.privateContributions, profile.contributions),
      commits: total,
      repos: perRepo.size,
      newRepos: profile.newRepos,
      pullRequests: profile.pullRequests,
      reviews: profile.reviews,
      issues: profile.issues,
      additions,
      deletions,
    },
    firstCommit: first
      ? {
          repo: firstHidden ? null : first.repo,
          sha: firstHidden ? null : first.sha,
          message: firstHidden ? null : first.message,
          at: first.at,
          offset: first.offset,
        }
      : null,
    calendar,
    clock,
    languages: rankLanguages(profile.repos, perRepo, input.files),
    topRepos: ranked
      .slice(0, TOP_REPOS)
      .map(([name, commits]) => (hidden.has(name) ? { name: null, commits, language: mainLanguage(name) } : { name, commits })),
    orgs: profile.orgs,
    stars: input.stars,
    external: input.external,
    achievements: input.achievements,
    offsets: [...new Set(samples.map((sample) => sample.offset))].sort((a, b) => a - b),
    topRepo,
    archetype: scoreArchetypes({
      repos: perRepo.size,
      topShare: topRepo?.share ?? 0,
      nightShare: clock.nightShare,
      weekendShare: clock.weekendShare,
      reviewRatio: share(profile.reviews, total),
      activeDays: calendar.activeDays,
    }),
  }
}
