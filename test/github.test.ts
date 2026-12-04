import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fetchCommits, fetchOwnRepos, fetchStars, type Graph } from '../src/wrapped/github.js'

const fake = (answer: (query: string, variables: Record<string, unknown>) => unknown): Graph =>
  (async (query: string, variables: Record<string, unknown>) => answer(query, variables)) as Graph

const node = (name: string, pushedAt: string, priv = true) => ({
  nameWithOwner: name,
  isPrivate: priv,
  pushedAt,
  owner: { __typename: 'Organization', login: name.split('/')[0], avatarUrl: 'x' },
  languages: { edges: [{ size: 1, node: { name: 'Go' } }] },
})

test('fetchOwnRepos stops at the first repo not pushed this year', async () => {
  const graph = fake(() => ({
    viewer: {
      repositories: {
        pageInfo: { hasNextPage: true, endCursor: 'c' },
        nodes: [node('o/a', '2026-05-01T00:00:00Z'), node('o/b', '2026-01-02T00:00:00Z'), node('o/old', '2025-11-01T00:00:00Z')],
      },
    },
  }))
  const { repos, truncated } = await fetchOwnRepos(graph, '2025-12-31T12:00:00Z', 300)
  assert.deepEqual(repos.map((repo) => repo.name), ['o/a', 'o/b'])
  assert.equal(repos[0]?.private, true)
  assert.equal(truncated, false)
})

test('fetchOwnRepos reports when it hits the cap', async () => {
  const graph = fake(() => ({
    viewer: { repositories: { pageInfo: { hasNextPage: true, endCursor: 'c' }, nodes: [node('o/a', '2026-05-01T00:00:00Z'), node('o/b', '2026-05-01T00:00:00Z')] } },
  }))
  const { repos, truncated } = await fetchOwnRepos(graph, '2025-12-31T12:00:00Z', 1)
  assert.equal(repos.length, 1)
  assert.equal(truncated, true)
})

test('fetchCommits throws on an unreadable repo instead of returning nothing', async () => {
  await assert.rejects(fetchCommits(fake(() => ({ repository: null })), 'o/gone', 'U_1', { since: 'a', until: 'b' }))
})

test('fetchCommits marks merge commits', async () => {
  const graph = fake(() => ({
    repository: {
      defaultBranchRef: {
        target: {
          history: {
            pageInfo: { hasNextPage: false, endCursor: null },
            nodes: [
              { oid: '1', messageHeadline: 'm', authoredDate: '2026-01-01T00:00:00Z', additions: 1, deletions: 0, parents: { totalCount: 2 } },
              { oid: '2', messageHeadline: 'c', authoredDate: '2026-01-02T00:00:00Z', additions: 1, deletions: 0, parents: { totalCount: 1 } },
            ],
          },
        },
      },
    },
  }))
  const commits = await fetchCommits(graph, 'o/r', 'U_1', { since: 'a', until: 'b' })
  assert.deepEqual(commits.map((commit) => commit.merge), [true, false])
})

test('stars gained this year are counted past the first 100', async () => {
  const stamps = (count: number, date: string) => Array.from({ length: count }, () => ({ starredAt: date }))
  const graph = fake((query) => {
    if (query.includes('user(login')) {
      return {
        user: {
          repositories: {
            pageInfo: { hasNextPage: false, endCursor: null },
            nodes: [{ nameWithOwner: 'me/hit', stargazerCount: 260, stargazers: { pageInfo: { hasNextPage: true, endCursor: 's1' }, edges: stamps(100, '2026-06-01T00:00:00Z') } }],
          },
        },
      }
    }
    return {
      repository: {
        stargazers: { pageInfo: { hasNextPage: true, endCursor: 's2' }, edges: [...stamps(50, '2026-02-01T00:00:00Z'), ...stamps(50, '2025-12-01T00:00:00Z')] },
      },
    }
  })
  const stars = await fetchStars(graph, 'me', 2026)
  assert.equal(stars.gained, 150)
  assert.equal(stars.total, 260)
})

test('fetchOwnRepos is not truncated when the cap lands exactly on a page boundary', async () => {
  let call = 0
  const graph = fake(() => {
    call++
    return {
      viewer: {
        repositories: call === 1
          ? { pageInfo: { hasNextPage: true, endCursor: 'c' }, nodes: [node('o/a', '2026-05-01T00:00:00Z'), node('o/b', '2026-05-01T00:00:00Z')] }
          : { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [node('o/old', '2025-01-01T00:00:00Z')] },
      },
    }
  })
  const { repos, truncated } = await fetchOwnRepos(graph, '2025-12-31T12:00:00Z', 2)
  assert.equal(repos.length, 2)
  assert.equal(truncated, false)
})
