// Minimal client for the chess.com Published-Data API (https://www.chess.com/news/view/published-data-api).
// Read-only, no auth. Requests are made one at a time: the API rate-limits parallel requests.

export type TimeClass = 'bullet' | 'blitz' | 'rapid' | 'daily'

export interface GamePlayer {
  username: string
  rating: number
  result: string
}

export interface Game {
  url: string
  pgn?: string
  time_control: string
  time_class: TimeClass
  end_time: number
  rated: boolean
  rules: string
  /** chess.com: URL of the opening page. */
  eco?: string
  /** Lichess: opening name, e.g. "Sicilian Defense: Najdorf Variation". */
  opening?: string
  accuracies?: { white: number; black: number }
  white: GamePlayer
  black: GamePlayer
}

export interface Profile {
  username: string
  name?: string
  avatar?: string
  title?: string
  country?: string
  joined?: number
}

const API = 'https://api.chess.com/pub'

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { signal })
    if (res.status === 429 && attempt < 3) {
      await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)))
      continue
    }
    if (res.status === 404) throw new ApiError('Player not found on chess.com.', 404)
    if (!res.ok) throw new ApiError(`chess.com answered ${res.status}.`, res.status)
    return (await res.json()) as T
  }
}

export async function fetchProfile(username: string, signal?: AbortSignal): Promise<Profile> {
  return getJson<Profile>(`${API}/player/${encodeURIComponent(username.toLowerCase())}`, signal)
}

export interface FetchProgress {
  done: number
  total: number
  games: number
}

/** Every game the player finished in `year`, oldest first. */
export async function fetchYearGames(
  username: string,
  year: number,
  onProgress?: (p: FetchProgress) => void,
  signal?: AbortSignal,
): Promise<Game[]> {
  const user = encodeURIComponent(username.toLowerCase())
  const { archives } = await getJson<{ archives: string[] }>(`${API}/player/${user}/games/archives`, signal)
  const months = archives.filter((u) => u.includes(`/games/${year}/`))
  const games: Game[] = []
  onProgress?.({ done: 0, total: months.length, games: 0 })
  for (let i = 0; i < months.length; i++) {
    const { games: monthGames } = await getJson<{ games: Game[] }>(months[i], signal)
    games.push(...monthGames)
    onProgress?.({ done: i + 1, total: months.length, games: games.length })
  }
  return games
    .filter((g) => new Date(g.end_time * 1000).getFullYear() === year)
    .sort((a, b) => a.end_time - b.end_time)
}
