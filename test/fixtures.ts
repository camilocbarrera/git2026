import type { Commit, Profile, RepoActivity } from '../src/wrapped/types.js'

export const repo = (name: string, priv: boolean, languages: [string, number][] = [['TypeScript', 100]]): RepoActivity => ({
  name,
  private: priv,
  owner: { login: name.split('/')[0] ?? name, avatarUrl: 'https://example.test/a.png', organization: true },
  languages: languages.map(([language, size]) => ({ name: language, size })),
})

let next = 0
export const commit = (repoName: string, iso: string, extra: Partial<Commit> = {}): Commit => ({
  repo: repoName,
  sha: `sha${String(++next).padStart(37, '0')}`,
  message: `work in ${repoName}`,
  at: Date.parse(iso),
  additions: 10,
  deletions: 2,
  merge: false,
  ...extra,
})

export const profile = (repos: RepoActivity[]): Profile => ({
  id: 'U_1',
  login: 'someone',
  name: 'Some One',
  avatarUrl: 'https://example.test/me.png',
  pullRequests: 1,
  reviews: 0,
  issues: 0,
  newRepos: 0,
  contributions: 100,
  privateContributions: 90,
  days: Array.from({ length: 365 }, (_, index) => (index % 2 ? 1 : 0)),
  orgs: [],
  repos,
})

export const EMPTY = {
  stars: { total: 0, gained: 0, top: null },
  external: { pulls: 0, repos: 0, top: null },
  achievements: [],
  samples: [],
}
