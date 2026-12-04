import { clearCookie, readCookie, setCookie } from '../../server/cookies.js'
import { MODE_COOKIE, STATE_COOKIE, TOKEN_COOKIE, TOKEN_SECONDS, exchangeCode, grantsPrivate } from '../../server/oauth.js'

const home = (request: Request, params: Record<string, string>, cookies: string[]): Response => {
  const url = new URL('/', request.url)
  url.search = new URLSearchParams(params).toString()
  const headers = new Headers({ location: url.toString(), 'cache-control': 'no-store' })
  cookies.forEach((cookie) => headers.append('set-cookie', cookie))
  return new Response(null, { status: 302, headers })
}

export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams
  const state = params.get('state')
  const code = params.get('code')
  const expected = readCookie(request, STATE_COOKIE)
  const [, lang = 'en', mode] = state?.split('.') ?? []
  const cleared = [clearCookie(STATE_COOKIE)]
  if (!state || !code || state !== expected) return home(request, { failed: '1', lang }, cleared)

  const granted = await exchangeCode(request, code).catch(() => null)
  if (!granted) return home(request, { failed: '1', lang }, cleared)
  // Private mode needs both the person's choice and GitHub's grant; a token that has `repo` from an earlier
  // sign-in still reads public data only when the person chose public this time.
  const everything = mode === 'private' && grantsPrivate(granted.scope)
  return home(request, { make: '1', lang }, [
    ...cleared,
    setCookie(TOKEN_COOKIE, granted.token, TOKEN_SECONDS),
    setCookie(MODE_COOKIE, everything ? 'private' : 'public', TOKEN_SECONDS),
  ])
}
