import { setCookie } from '../../server/cookies.js'
import { STATE_COOKIE, STATE_SECONDS, authorizeUrl } from '../../server/oauth.js'

const LANGUAGE = /^[a-z]{2}$/

export function GET(request: Request): Response {
  const params = new URL(request.url).searchParams
  const asked = params.get('lang') ?? ''
  // Private mode only from a click on this site: a link elsewhere must not quietly re-use an earlier `repo` grant
  // and republish a story with private counts. Browsers send Sec-Fetch-Site on every navigation.
  const everything = params.get('private') === '1' && request.headers.get('sec-fetch-site') === 'same-origin'
  // The choice rides in the state, which the callback only trusts when it matches the cookie set here.
  const state = `${crypto.randomUUID()}.${LANGUAGE.test(asked) ? asked : 'en'}.${everything ? 'private' : 'public'}`
  return new Response(null, {
    status: 302,
    headers: {
      location: authorizeUrl(request, state, everything),
      'set-cookie': setCookie(STATE_COOKIE, state, STATE_SECONDS),
      'cache-control': 'no-store',
    },
  })
}
