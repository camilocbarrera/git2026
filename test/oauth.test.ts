import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { GET as callback } from '../api/auth/callback.js'
import { GET as login } from '../api/auth/login.js'
import { authorizeUrl, grantsPrivate } from '../server/oauth.js'

const realFetch = globalThis.fetch
beforeEach(() => {
  process.env.GITHUB_CLIENT_ID = 'test-client'
  process.env.GITHUB_CLIENT_SECRET = 'test-secret'
})
afterEach(() => {
  globalThis.fetch = realFetch
})

const request = new Request('https://git2026.test/api/auth/login')

test('the default sign-in asks GitHub for no scope', () => {
  assert.equal(new URL(authorizeUrl(request, 's')).searchParams.has('scope'), false)
  assert.equal(new URL(authorizeUrl(request, 's', true)).searchParams.get('scope'), 'repo')
})

test('only the exact repo scope counts as a private grant', () => {
  assert.equal(grantsPrivate('repo'), true)
  assert.equal(grantsPrivate('read:user,repo'), true)
  assert.equal(grantsPrivate('public_repo'), false)
  assert.equal(grantsPrivate('repo:status'), false)
  assert.equal(grantsPrivate(''), false)
  assert.equal(grantsPrivate(undefined), false)
})

test('login carries the choice in the state and asks for repo only when private', () => {
  const choose = (query: string, site = 'same-origin') => {
    const response = login(new Request(`https://git2026.test/api/auth/login?${query}`, { headers: { 'sec-fetch-site': site } }))
    return new URL(response.headers.get('location') ?? '')
  }
  const open = choose('lang=es')
  assert.equal(open.searchParams.has('scope'), false)
  assert.match(open.searchParams.get('state') ?? '', /\.es\.public$/)
  const closed = choose('lang=es&private=1')
  assert.equal(closed.searchParams.get('scope'), 'repo')
  assert.match(closed.searchParams.get('state') ?? '', /\.es\.private$/)
  // A link on another site cannot switch someone into private mode.
  const forged = choose('lang=es&private=1', 'cross-site')
  assert.equal(forged.searchParams.has('scope'), false)
  assert.match(forged.searchParams.get('state') ?? '', /\.es\.public$/)
})

const finish = async (mode: string, granted: string, stateCookie?: string) => {
  globalThis.fetch = (async () => Response.json({ access_token: 'gho_test', scope: granted })) as typeof fetch
  const state = `uuid.es.${mode}`
  const response = await callback(
    new Request(`https://git2026.test/api/auth/callback?state=${state}&code=c`, { headers: { cookie: `git2026_state=${stateCookie ?? state}` } }),
  )
  const cookies = response.headers.getSetCookie()
  return { location: response.headers.get('location') ?? '', mode: cookies.find((cookie) => cookie.startsWith('git2026_mode=')) }
}

test('private mode needs both the choice and the grant', async () => {
  assert.match((await finish('private', 'repo')).mode ?? '', /^git2026_mode=private;/)
  assert.match((await finish('private', '')).mode ?? '', /^git2026_mode=public;/)
  assert.match((await finish('public', 'repo')).mode ?? '', /^git2026_mode=public;/)
})

test('a state that does not match the cookie fails and sets no token', async () => {
  const result = await finish('private', 'repo', 'uuid.es.public')
  assert.match(result.location, /failed=1/)
  assert.equal(result.mode, undefined)
})
