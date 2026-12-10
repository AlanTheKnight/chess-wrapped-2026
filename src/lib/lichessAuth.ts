/**
 * Optional "Log in with Lichess" (OAuth2 authorization code + PKCE, no client secret, no backend).
 * The token only raises Lichess's rate limit for the games export; it is stored in this browser
 * only and sent only to lichess.org. Scope is empty: read access to public data.
 */

const HOST = 'https://lichess.org'
const CLIENT_ID = 'chess-wrapped-2026'
const TOKEN_KEY = 'chess-wrapped:lichess-token'
const FLOW_KEY = 'chess-wrapped:lichess-flow'

type Stored = { token: string; exp: number }

const redirectUri = () => location.origin + location.pathname

function b64url(bytes: Uint8Array) {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function random(n = 32) {
  return b64url(crypto.getRandomValues(new Uint8Array(n)))
}

export function getToken(): string | null {
  try {
    const raw = localStorage.getItem(TOKEN_KEY)
    if (!raw) return null
    const s = JSON.parse(raw) as Stored
    if (!s.token || s.exp < Date.now()) {
      localStorage.removeItem(TOKEN_KEY)
      return null
    }
    return s.token
  } catch {
    return null
  }
}

export function logout() {
  try {
    localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* ignore */
  }
}

export async function startLogin() {
  const verifier = random(48)
  const state = random(16)
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  sessionStorage.setItem(FLOW_KEY, JSON.stringify({ verifier, state }))
  const q = new URLSearchParams({
    response_type: 'code',
    client_id: CLIENT_ID,
    redirect_uri: redirectUri(),
    code_challenge_method: 'S256',
    code_challenge: b64url(new Uint8Array(digest)),
    state,
  })
  location.assign(`${HOST}/oauth?${q}`)
}

export type LoginResult = 'none' | 'ok' | 'failed'

/** Call once on page load: finishes the redirect round trip if we're returning from Lichess. */
export async function finishLoginIfRedirected(): Promise<LoginResult> {
  const p = new URLSearchParams(location.search)
  const code = p.get('code')
  const state = p.get('state')
  const denied = p.get('error')
  if (!(code && state) && !denied) return 'none'

  const clean = () => history.replaceState(null, '', location.pathname + location.hash)
  let flow: { verifier: string; state: string } | null = null
  try {
    flow = JSON.parse(sessionStorage.getItem(FLOW_KEY) ?? 'null')
    sessionStorage.removeItem(FLOW_KEY)
  } catch {
    /* ignore */
  }
  clean()
  if (denied || !code || !flow || flow.state !== state) return 'failed'

  try {
    const res = await fetch(`${HOST}/api/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        code,
        code_verifier: flow.verifier,
        redirect_uri: redirectUri(),
        client_id: CLIENT_ID,
      }),
    })
    if (!res.ok) return 'failed'
    const j = (await res.json()) as { access_token?: string; expires_in?: number }
    if (!j.access_token) return 'failed'
    const exp = Date.now() + (j.expires_in ?? 31_536_000) * 1000
    localStorage.setItem(TOKEN_KEY, JSON.stringify({ token: j.access_token, exp }))
    return 'ok'
  } catch {
    return 'failed'
  }
}
