import { clearCookie, readCookie } from '../server/cookies.js'
import { MODE_COOKIE, TOKEN_COOKIE } from '../server/oauth.js'
import { YEAR, isFresh, readStory, saveStory } from '../server/stories.js'
import { LOGIN } from '../src/project.js'
import { generateWrapped, viewerLogin } from '../src/wrapped/generate.js'

const json = (body: unknown, status: number, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } })

export async function GET(request: Request): Promise<Response> {
  const login = new URL(request.url).searchParams.get('u') ?? ''
  if (!LOGIN.test(login)) return json({ error: 'invalid' }, 400)
  const story = await readStory(login)
  if (!story) return json({ error: 'missing' }, 404, { 'cache-control': 'no-store' })
  return json(story, 200, { 'cache-control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=600' })
}

export async function POST(request: Request): Promise<Response> {
  const token = readCookie(request, TOKEN_COOKIE)
  if (!token) return json({ error: 'signed-out' }, 401)
  const everything = readCookie(request, MODE_COOKIE) === 'private'
  const done = new Headers({ 'content-type': 'application/json', 'cache-control': 'no-store' })
  done.append('set-cookie', clearCookie(TOKEN_COOKIE))
  done.append('set-cookie', clearCookie(MODE_COOKIE))
  try {
    const login = await viewerLogin(token)
    if (!(await isFresh(login, everything))) {
      const { wrapped } = await generateWrapped(token, login, YEAR, { private: everything })
      await saveStory(wrapped)
    }
    return new Response(JSON.stringify({ login: login.toLowerCase() }), { status: 200, headers: done })
  } catch (error) {
    console.error('story generation failed', error instanceof Error ? error.message : 'unknown error')
    return new Response(JSON.stringify({ error: 'failed' }), { status: 502, headers: done })
  }
}
