import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { countWrittenLines, generateWrapped, onceEach, withPrivateOrgs } from '../src/wrapped/generate.js'
import type { Rest } from '../src/wrapped/github.js'
import { commit, repo } from './fixtures.js'

const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
})

test('private mode refuses to describe an account other than the token owner', async () => {
  globalThis.fetch = (async () => Response.json({ data: { viewer: { login: 'token-owner' } } })) as typeof fetch
  await assert.rejects(generateWrapped('t', 'someone-else', 2026, { private: true }), /your own account/)
})

test('an org reached only through private repos is shown only when membership is public', async () => {
  const rest: Rest = async (path) => new Response(null, { status: path.includes('/orgs/open-org/') ? 204 : 404 })
  const repos = [repo('open-org/x', true), repo('hidden-org/y', true)]
  const commits = [commit('open-org/x', '2026-02-01T00:00:00Z'), commit('hidden-org/y', '2026-02-01T00:00:00Z'), commit('hidden-org/y', '2026-02-02T00:00:00Z')]
  const orgs = await withPrivateOrgs(rest, 'me', [], repos, commits)
  assert.deepEqual(orgs.map((org) => [org.name, org.contributions]), [['open-org', 1]])
})

test('a commit that shows up in a fork and its upstream counts once', () => {
  const shared = commit('upstream/x', '2026-02-01T00:00:00Z')
  const lists = onceEach([[shared, commit('upstream/x', '2026-02-02T00:00:00Z')], [{ ...shared, repo: 'me/x-fork' }]])
  assert.deepEqual(lists.map((list) => list.length), [2, 0])
})

test('big commits keep only lines in written code; small and unreadable ones keep GitHub totals', async () => {
  const big = commit('me/app', '2026-03-01T00:00:00Z', { additions: 15_000, deletions: 100 })
  const unreadable = commit('me/app', '2026-03-02T00:00:00Z', { additions: 900, deletions: 0 })
  const small = commit('me/app', '2026-03-03T00:00:00Z', { additions: 40, deletions: 5 })
  const merge = commit('me/app', '2026-03-04T00:00:00Z', { additions: 9_000, deletions: 0, merge: true })
  let reads = 0
  const detail = async (target: { sha: string }) => {
    reads++
    if (target.sha !== big.sha) return null
    return [
      { filename: 'package-lock.json', additions: 14_000, deletions: 90 },
      { filename: 'src/Form.tsx', additions: 900, deletions: 10 },
      { filename: 'docs/notes.md', additions: 100, deletions: 0 },
    ]
  }
  const result = await countWrittenLines(detail, [big, unreadable, small, merge], [repo('me/app', false)])
  assert.deepEqual(result.map((item) => [item.additions, item.deletions]), [[900, 10], [900, 0], [40, 5], [9_000, 0]])
  assert.equal(reads, 2, 'only non-merge commits over the threshold are re-read')
})
