import { fetchAchievements } from './achievements.js'
import { createGraph, fetchCommits, fetchExternal, fetchProfile, fetchStars, pooled } from './github.js'
import { buildWrapped } from './insights.js'
import { sampleOffsets } from './offsets.js'
import type { Wrapped } from './types.js'

const HALF_DAY = 12 * 3_600_000
const OFFSET_SAMPLES = 40
const PARALLEL_REPOS = 6

export type Generated = { wrapped: Wrapped; commits: number; repos: number; samples: number }

export const generateWrapped = async (token: string, login: string, year: number, includePrivate = false): Promise<Generated> => {
  const window = {
    since: new Date(Date.UTC(year, 0, 1) - HALF_DAY).toISOString(),
    until: new Date(Date.UTC(year + 1, 0, 1) + HALF_DAY).toISOString(),
  }
  const graph = createGraph(token)
  const [profile, stars, external, achievements] = await Promise.all([
    fetchProfile(graph, login, year, includePrivate),
    fetchStars(graph, login, year),
    fetchExternal(graph, login, year),
    fetchAchievements(login).catch(() => []),
  ])
  const histories = await pooled(profile.repos, PARALLEL_REPOS, (repo) =>
    fetchCommits(graph, repo.name, profile.id, window).catch((error: unknown) => {
      if (includePrivate) throw error
      return []
    }),
  )
  const commits = histories.flat()
  const samples = await sampleOffsets(commits, OFFSET_SAMPLES).catch(() => [])
  const wrapped = buildWrapped({ year, profile, stars, external, achievements, commits, samples })
  return { wrapped, commits: commits.length, repos: profile.repos.length, samples: samples.length }
}

export const viewerLogin = async (token: string): Promise<string> => {
  const { viewer } = await createGraph(token)<{ viewer: { login: string } }>('query { viewer { login } }', {})
  return viewer.login
}
