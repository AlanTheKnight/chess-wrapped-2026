// One place that knows what differs between chess.com and Lichess.
import { fetchProfile, fetchYearGames, type FetchProgress, type Game, type Profile } from './chesscom'
import { fetchLichessProfile, fetchLichessYearGames } from './lichess'

export type Source = 'chesscom' | 'lichess'

export interface SourceInfo {
  label: string
  /** Username rule, matching what each site allows. */
  nameRe: RegExp
  nameHint: string
  profileUrl: (name: string) => string
  archiveUrl: (name: string) => string
  fetchProfile: (name: string, signal?: AbortSignal) => Promise<Profile>
  fetchGames: (name: string, year: number, onProgress?: (p: FetchProgress) => void, signal?: AbortSignal) => Promise<Game[]>
}

export const SOURCES: Record<Source, SourceInfo> = {
  chesscom: {
    label: 'chess.com',
    nameRe: /^[A-Za-z0-9_-]{3,25}$/,
    nameHint: 'Usernames are 3–25 letters, digits, - or _.',
    profileUrl: (n) => `https://www.chess.com/member/${encodeURIComponent(n)}`,
    archiveUrl: (n) => `https://www.chess.com/games/archive/${encodeURIComponent(n)}`,
    fetchProfile,
    fetchGames: fetchYearGames,
  },
  lichess: {
    label: 'Lichess',
    nameRe: /^[A-Za-z0-9_-]{2,30}$/,
    nameHint: 'Usernames are 2–30 letters, digits, - or _.',
    profileUrl: (n) => `https://lichess.org/@/${encodeURIComponent(n)}`,
    archiveUrl: (n) => `https://lichess.org/@/${encodeURIComponent(n)}/all`,
    fetchProfile: fetchLichessProfile,
    fetchGames: fetchLichessYearGames,
  },
}

export const SOURCE_ORDER: Source[] = ['chesscom', 'lichess']
