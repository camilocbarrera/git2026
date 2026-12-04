export const STATE_COOKIE = 'git2026_state'
export const TOKEN_COOKIE = 'git2026_token'
/** Holds `private` only when the person chose private repos and GitHub granted the `repo` scope. */
export const MODE_COOKIE = 'git2026_mode'
export const PRIVATE_SCOPE = 'repo'
export const STATE_SECONDS = 600
export const TOKEN_SECONDS = 600

const AUTHORIZE = 'https://github.com/login/oauth/authorize'
const EXCHANGE = 'https://github.com/login/oauth/access_token'

const setting = (name: string): string => {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set`)
  return value
}

const callbackOf = (request: Request) => new URL('/api/auth/callback', request.url).toString()

/** Without `everything` the app asks for no scope at all, so the token reads public data only. */
export const authorizeUrl = (request: Request, state: string, everything = false): string => {
  const url = new URL(AUTHORIZE)
  url.search = new URLSearchParams({
    client_id: setting('GITHUB_CLIENT_ID'),
    redirect_uri: callbackOf(request),
    state,
    ...(everything ? { scope: PRIVATE_SCOPE } : {}),
  }).toString()
  return url.toString()
}

/** True when GitHub's comma-separated scope list grants `repo`. */
export const grantsPrivate = (scope: string | undefined): boolean =>
  (scope ?? '').split(',').some((granted) => granted.trim() === PRIVATE_SCOPE)

export const exchangeCode = async (request: Request, code: string): Promise<{ token: string; scope: string } | null> => {
  const response = await fetch(EXCHANGE, {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: JSON.stringify({
      client_id: setting('GITHUB_CLIENT_ID'),
      client_secret: setting('GITHUB_CLIENT_SECRET'),
      code,
      redirect_uri: callbackOf(request),
    }),
  })
  const payload = (await response.json()) as { access_token?: string; scope?: string }
  return payload.access_token ? { token: payload.access_token, scope: payload.scope ?? '' } : null
}
