// Lichess API client (https://lichess.org/api). Games are streamed as NDJSON and mapped into the same
// `Game` shape the chess.com client produces, so stats, charts and boards work for either source.
import { getToken, logout } from './lichessAuth'
import { ApiError, type FetchProgress, type Game, type Profile, type TimeClass } from './chesscom'

const API = 'https://lichess.org/api'

interface LiPlayer {
  user?: { name: string }
  rating?: number
  aiLevel?: number
  analysis?: { accuracy?: number }
}

interface LiGame {
  id: string
  rated: boolean
  variant: string
  speed: string
  createdAt: number
  lastMoveAt?: number
  status: string
  winner?: 'white' | 'black'
  players: { white: LiPlayer; black: LiPlayer }
  opening?: { eco?: string; name: string }
  pgn?: string
  clock?: { initial: number; increment: number }
}

const SPEED: Record<string, TimeClass> = {
  ultraBullet: 'bullet',
  bullet: 'bullet',
  blitz: 'blitz',
  rapid: 'rapid',
  classical: 'rapid',
  correspondence: 'daily',
}

const FINISHED = new Set(['mate', 'resign', 'stalemate', 'timeout', 'draw', 'outoftime', 'variantEnd', 'cheat'])

/** Per-player result codes, in the vocabulary the stats already understand. */
function results(g: LiGame): [white: string, black: string] | null {
  if (!FINISHED.has(g.status)) return null
  if (!g.winner) return g.status === 'stalemate' ? ['stalemate', 'stalemate'] : ['agreed', 'agreed']
  const lost =
    g.status === 'mate' ? 'checkmated'
    : g.status === 'timeout' || g.status === 'outoftime' ? 'timeout'
    : g.status === 'cheat' ? 'abandoned'
    : 'resigned'
  return g.winner === 'white' ? ['win', lost] : [lost, 'win']
}

function player(p: LiPlayer, result: string) {
  return {
    username: p.user?.name ?? (p.aiLevel ? `Stockfish ${p.aiLevel}` : 'Anonymous'),
    rating: p.rating ?? 0,
    result,
  }
}

/** Returns null for games we should not count: unfinished, aborted, or played against the computer. */
export function toGame(g: LiGame): Game | null {
  const res = results(g)
  if (!res || g.players.white.aiLevel || g.players.black.aiLevel) return null
  const acc = { white: g.players.white.analysis?.accuracy, black: g.players.black.analysis?.accuracy }
  return {
    url: `https://lichess.org/${g.id}`,
    pgn: g.pgn,
    time_control: g.clock ? `${g.clock.initial}+${g.clock.increment}` : '1/86400',
    time_class: SPEED[g.speed] ?? 'blitz',
    end_time: Math.floor((g.lastMoveAt ?? g.createdAt) / 1000),
    rated: g.rated,
    rules: g.variant === 'standard' ? 'chess' : g.variant,
    opening: g.opening?.name,
    accuracies: acc.white != null && acc.black != null ? { white: acc.white, black: acc.black } : undefined,
    white: player(g.players.white, res[0]),
    black: player(g.players.black, res[1]),
  }
}

export async function fetchLichessProfile(username: string, signal?: AbortSignal): Promise<Profile> {
  const res = await fetch(`${API}/user/${encodeURIComponent(username)}`, { signal })
  if (res.status === 404) throw new ApiError('Player not found on Lichess.', 404)
  if (!res.ok) throw new ApiError(`Lichess answered ${res.status}.`, res.status)
  const u = (await res.json()) as {
    username: string
    disabled?: boolean
    createdAt?: number
    profile?: { firstName?: string; realName?: string; country?: string }
  }
  if (u.disabled) throw new ApiError('That Lichess account is closed.', 404)
  return {
    username: u.username,
    name: u.profile?.firstName ?? u.profile?.realName,
    country: u.profile?.country,
    joined: u.createdAt ? Math.floor(u.createdAt / 1000) : undefined,
  }
}

/** Streams every game the player finished in `year`, oldest first. `total` stays 0: Lichess doesn't say. */
export async function fetchLichessYearGames(
  username: string,
  year: number,
  onProgress?: (p: FetchProgress) => void,
  signal?: AbortSignal,
): Promise<Game[]> {
  const params = new URLSearchParams({
    since: String(new Date(year, 0, 1).getTime()),
    until: String(new Date(year + 1, 0, 1).getTime()),
    sort: 'dateAsc',
    opening: 'true',
    clocks: 'true',
    pgnInJson: 'true',
    accuracy: 'true',
  })
  const url = `${API}/games/user/${encodeURIComponent(username)}?${params}`
  const get = (token: string | null) =>
    fetch(url, {
      headers: { Accept: 'application/x-ndjson', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      signal,
    })
  const token = getToken()
  let res = await get(token)
  if (res.status === 401 && token) {
    // Expired or revoked token: forget it and carry on anonymously.
    logout()
    res = await get(null)
  }
  if (res.status === 429) throw new ApiError('Lichess is rate limiting requests. Wait a minute and try again.', 429)
  if (res.status === 404) throw new ApiError('Player not found on Lichess.', 404)
  if (!res.ok) throw new ApiError(`Lichess answered ${res.status}.`, res.status)

  const games: Game[] = []
  let seen = 0
  const take = (line: string) => {
    if (!line.trim()) return
    const g = toGame(JSON.parse(line) as LiGame)
    seen++
    if (g) games.push(g)
    if (seen % 25 === 0) onProgress?.({ done: 0, total: 0, games: games.length })
  }

  if (res.body) {
    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      lines.forEach(take)
    }
    take(buffer + decoder.decode())
  } else {
    ;(await res.text()).split('\n').forEach(take)
  }
  onProgress?.({ done: 0, total: 0, games: games.length })
  return games.sort((a, b) => a.end_time - b.end_time)
}
