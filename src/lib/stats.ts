import type { Game, Profile, TimeClass } from './chesscom'
import { readPgn, secondsPlayed } from './pgn'
import type { Source } from './source'

export type Outcome = 'win' | 'draw' | 'loss'

const DRAW_CODES = new Set(['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'])

const WIN_METHOD: Record<string, string> = {
  checkmated: 'Checkmate',
  resigned: 'Resignation',
  timeout: 'On time',
  abandoned: 'Abandoned',
}

export interface Ranked {
  name: string
  count: number
  detail?: string
}

export interface RatingArc {
  timeClass: TimeClass
  games: number
  start: number
  end: number
  peak: number
  peakDate: number
  low: number
}

export interface WldRow {
  name: string
  games: number
  wins: number
  draws: number
  losses: number
}

export interface OpeningBoard {
  color: 'white' | 'black'
  name: string
  games: number
  /** The most common first plies of this opening, in SAN. */
  moves: string[]
}

export interface WrappedStats {
  source: Source
  username: string
  displayName: string
  avatar?: string
  year: number
  games: number
  wins: number
  draws: number
  losses: number
  winRate: number
  minutes: number
  moves: number
  timeClasses: Ranked[]
  favoriteTimeClass: TimeClass
  winMethods: Ranked[]
  openings: Ranked[]
  firstMoveWhite: { move: string; share: number } | null
  ratings: RatingArc | null
  /** Rating after each rated game of the favourite time class, thinned to at most ~80 points. */
  ratingSeries: { t: number; r: number }[]
  monthly: { games: number; wins: number }[]
  weakOpenings: WldRow[]
  byColor: { white: WldRow; black: WldRow }
  nemesis: { name: string; losses: number; games: number } | null
  openingBoards: OpeningBoard[]
  busiestDay: { date: number; games: number } | null
  activeDays: number
  topHour: { hour: number; share: number } | null
  nightShare: number
  rivals: Ranked[]
  bestWin: { opponent: string; rating: number; date: number; url: string; timeClass: TimeClass } | null
  longestStreak: number
  bestAccuracy: { value: number; opponent: string; date: number; url: string } | null
  avgAccuracy: number | null
  longestGame: { plies: number; opponent: string; date: number; url: string } | null
  fastestMate: { plies: number; opponent: string; date: number; url: string; moves: string[] } | null
  persona: Persona
}

export interface Persona {
  name: string
  line: string
}

const APOSTROPHES: Record<string, string> = {
  Queens: "Queen's", Kings: "King's", Bishops: "Bishop's", Alekhines: "Alekhine's", Owens: "Owen's",
  Birds: "Bird's", Petrovs: "Petrov's", Philidors: "Philidor's", Larsens: "Larsen's", Nimzowitschs: "Nimzowitsch's",
  Pirc: 'Pirc', Mieses: 'Mieses', Damianos: "Damiano's", Polish: 'Polish',
}
const FAMILY_END = new Set(['Defense', 'Opening', 'Game', 'Gambit', 'Attack', 'System', 'Countergambit'])

/** Opening family from a chess.com opening URL ("…/openings/Sicilian-Defense-Najdorf-Variation-6.Be3" -> "Sicilian
 *  Defense") or from a Lichess opening name ("Sicilian Defense: Najdorf Variation" -> "Sicilian Defense"). */
export function openingFamily(ecoUrl: string | undefined, name?: string): string | null {
  if (name) return name.split(':')[0].trim() || null
  if (!ecoUrl) return null
  const slug = ecoUrl.split('/openings/')[1]
  if (!slug) return null
  const words: string[] = []
  for (const w of slug.split('-')) {
    if (/^\d/.test(w) || w.includes('.')) break
    words.push(APOSTROPHES[w] ?? w)
    if (FAMILY_END.has(w) && words.length >= 2) break
    if (words.length >= 4) break
  }
  return words.length ? words.join(' ') : null
}

function count<T>(items: T[], key: (t: T) => string | null | undefined): Map<string, number> {
  const m = new Map<string, number>()
  for (const it of items) {
    const k = key(it)
    if (k) m.set(k, (m.get(k) ?? 0) + 1)
  }
  return m
}

function top(m: Map<string, number>, n: number): Ranked[] {
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([name, c]) => ({ name, count: c }))
}

function dayKey(ts: number) {
  const d = new Date(ts * 1000)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

export function computeStats(
  username: string,
  profile: Profile | null,
  games: Game[],
  year: number,
  source: Source = 'chesscom',
): WrappedStats {
  const me = username.toLowerCase()
  const rows = games
    .filter((g) => g.white.username.toLowerCase() === me || g.black.username.toLowerCase() === me)
    .map((g) => {
      const white = g.white.username.toLowerCase() === me
      const self = white ? g.white : g.black
      const opp = white ? g.black : g.white
      const outcome: Outcome = self.result === 'win' ? 'win' : DRAW_CODES.has(self.result) ? 'draw' : 'loss'
      const facts = readPgn(g.pgn)
      const accuracy = g.accuracies ? (white ? g.accuracies.white : g.accuracies.black) : undefined
      return { g, white, self, opp, outcome, facts, accuracy }
    })

  const wins = rows.filter((r) => r.outcome === 'win').length
  const draws = rows.filter((r) => r.outcome === 'draw').length
  const losses = rows.length - wins - draws

  let seconds = 0
  let moves = 0
  for (const r of rows) {
    seconds += secondsPlayed(r.g.time_control, r.facts) ?? 0
    moves += Math.ceil(r.facts.plies / 2)
  }

  const tcCounts = count(rows, (r) => r.g.time_class)
  const timeClasses = top(tcCounts, 4)
  const favoriteTimeClass = (timeClasses[0]?.name ?? 'blitz') as TimeClass

  const winMethods = top(
    count(rows.filter((r) => r.outcome === 'win'), (r) => WIN_METHOD[r.opp.result] ?? 'Other'),
    4,
  )

  const standard = rows.filter((r) => r.g.rules === 'chess')
  const openingCounts = count(standard, (r) => openingFamily(r.g.eco, r.g.opening))
  const openings = top(openingCounts, 5).map((o) => {
    const mine = standard.filter((r) => openingFamily(r.g.eco, r.g.opening) === o.name)
    const w = mine.filter((r) => r.outcome === 'win').length
    return { ...o, detail: `${Math.round((w / mine.length) * 100)}% won` }
  })

  const asWhite = standard.filter((r) => r.white && r.facts.firstMove)
  const firstMoves = top(count(asWhite, (r) => r.facts.firstMove), 1)[0]
  const firstMoveWhite = firstMoves
    ? { move: firstMoves.name, share: firstMoves.count / asWhite.length }
    : null

  // Rating arc for the most-played time class, rated games only.
  let ratings: RatingArc | null = null
  const ratedMain = rows.filter((r) => r.g.rated && r.g.time_class === favoriteTimeClass)
  if (ratedMain.length >= 2) {
    let peak = ratedMain[0]
    let low = ratedMain[0].self.rating
    for (const r of ratedMain) {
      if (r.self.rating > peak.self.rating) peak = r
      low = Math.min(low, r.self.rating)
    }
    ratings = {
      timeClass: favoriteTimeClass,
      games: ratedMain.length,
      start: ratedMain[0].self.rating,
      end: ratedMain[ratedMain.length - 1].self.rating,
      peak: peak.self.rating,
      peakDate: peak.g.end_time,
      low,
    }
  }

  const perDay = count(rows, (r) => dayKey(r.g.end_time))
  let busiestDay: WrappedStats['busiestDay'] = null
  for (const r of rows) {
    const c = perDay.get(dayKey(r.g.end_time))!
    if (!busiestDay || c > busiestDay.games) busiestDay = { date: r.g.end_time, games: c }
  }

  const hours = count(rows, (r) => String(new Date(r.g.end_time * 1000).getHours()))
  const topHourEntry = top(hours, 1)[0]
  const topHour = topHourEntry ? { hour: +topHourEntry.name, share: topHourEntry.count / rows.length } : null
  const night = rows.filter((r) => {
    const h = new Date(r.g.end_time * 1000).getHours()
    return h >= 22 || h < 5
  }).length

  const rivalCounts = count(rows, (r) => r.opp.username)
  const rivals = top(rivalCounts, 5).map((o) => {
    const vs = rows.filter((r) => r.opp.username === o.name)
    const w = vs.filter((r) => r.outcome === 'win').length
    const d = vs.filter((r) => r.outcome === 'draw').length
    return { ...o, detail: `${w}W ${d}D ${vs.length - w - d}L` }
  })

  let bestWin: WrappedStats['bestWin'] = null
  for (const r of rows) {
    if (r.outcome !== 'win' || !r.g.rated) continue
    if (!bestWin || r.opp.rating > bestWin.rating)
      bestWin = { opponent: r.opp.username, rating: r.opp.rating, date: r.g.end_time, url: r.g.url, timeClass: r.g.time_class }
  }

  let longestStreak = 0
  let run = 0
  for (const r of rows) {
    run = r.outcome === 'win' ? run + 1 : 0
    longestStreak = Math.max(longestStreak, run)
  }

  const withAcc = rows.filter((r) => typeof r.accuracy === 'number')
  let bestAccuracy: WrappedStats['bestAccuracy'] = null
  for (const r of withAcc)
    if (!bestAccuracy || r.accuracy! > bestAccuracy.value)
      bestAccuracy = { value: r.accuracy!, opponent: r.opp.username, date: r.g.end_time, url: r.g.url }
  const avgAccuracy = withAcc.length >= 5 ? withAcc.reduce((s, r) => s + r.accuracy!, 0) / withAcc.length : null

  let longestGame: WrappedStats['longestGame'] = null
  let fastestMate: WrappedStats['fastestMate'] = null
  for (const r of rows) {
    const p = r.facts.plies
    if (!longestGame || p > longestGame.plies)
      longestGame = { plies: p, opponent: r.opp.username, date: r.g.end_time, url: r.g.url }
    if (r.g.rules === 'chess' && r.outcome === 'win' && r.opp.result === 'checkmated' && p > 0 && (!fastestMate || p < fastestMate.plies))
      fastestMate = { plies: p, opponent: r.opp.username, date: r.g.end_time, url: r.g.url, moves: r.facts.moves }
  }

  // Rating line: every rated game of the favourite time class, thinned for drawing.
  const ratingSeries: { t: number; r: number }[] = []
  if (ratedMain.length >= 2) {
    const keep = new Set<number>([0, ratedMain.length - 1])
    const step = Math.max(1, Math.ceil(ratedMain.length / 80))
    for (let i = 0; i < ratedMain.length; i += step) keep.add(i)
    let peakIdx = 0
    ratedMain.forEach((r, i) => { if (r.self.rating > ratedMain[peakIdx].self.rating) peakIdx = i })
    keep.add(peakIdx)
    for (const i of [...keep].sort((a, b) => a - b)) ratingSeries.push({ t: ratedMain[i].g.end_time, r: ratedMain[i].self.rating })
  }

  const monthly = Array.from({ length: 12 }, () => ({ games: 0, wins: 0 }))
  for (const r of rows) {
    const m = monthly[new Date(r.g.end_time * 1000).getMonth()]
    m.games++
    if (r.outcome === 'win') m.wins++
  }

  const wld = (name: string, list: typeof rows): WldRow => ({
    name,
    games: list.length,
    wins: list.filter((r) => r.outcome === 'win').length,
    draws: list.filter((r) => r.outcome === 'draw').length,
    losses: list.filter((r) => r.outcome === 'loss').length,
  })
  const byColor = { white: wld('White', rows.filter((r) => r.white)), black: wld('Black', rows.filter((r) => !r.white)) }

  // Openings that hurt: scoring under 50%, worst first. Prefer openings with a meaningful sample, i.e. at least the
  // average games per opening for this player (and never under 5); if that leaves fewer than 2, fall back to 4+ games.
  const allOpenings = [...new Set(standard.map((r) => openingFamily(r.g.eco, r.g.opening)).filter((n): n is string => !!n))]
    .map((name) => wld(name, standard.filter((r) => openingFamily(r.g.eco, r.g.opening) === name)))
  const score = (o: WldRow) => (o.wins + o.draws / 2) / o.games
  const losing = allOpenings.filter((o) => score(o) < 0.5)
  const avgGames = allOpenings.reduce((n, o) => n + o.games, 0) / (allOpenings.length || 1)
  const minGames = Math.max(5, Math.round(avgGames))
  const solid = losing.filter((o) => o.games >= minGames)
  const weakOpenings = (solid.length >= 2 ? solid : losing.filter((o) => o.games >= 4))
    .sort((a, b) => score(a) - score(b) || b.games - a.games)
    .slice(0, 4)

  const lossesBy = count(rows.filter((r) => r.outcome === 'loss'), (r) => r.opp.username)
  const worst = top(lossesBy, 1)[0]
  const nemesis = worst && worst.count >= 2
    ? { name: worst.name, losses: worst.count, games: rivalCounts.get(worst.name) ?? worst.count }
    : null

  // One board per colour: the most common first eight plies of the opening you played most.
  const openingBoards: OpeningBoard[] = []
  for (const color of ['white', 'black'] as const) {
    const mine = standard.filter((r) => (color === 'white') === r.white && openingFamily(r.g.eco, r.g.opening))
    const fam = top(count(mine, (r) => openingFamily(r.g.eco, r.g.opening)), 1)[0]
    if (!fam || fam.count < 2) continue
    const lines = mine
      .filter((r) => openingFamily(r.g.eco, r.g.opening) === fam.name && r.facts.moves.length >= 8)
      .map((r) => r.facts.moves.slice(0, 8))
    const common = top(count(lines, (m) => m.join(' ')), 1)[0]
    if (common) openingBoards.push({ color, name: fam.name, games: fam.count, moves: common.name.split(' ') })
  }

  const stats: WrappedStats = {
    source,
    username: profile?.username ?? username,
    displayName: profile?.name?.split(' ')[0] || profile?.username || username,
    avatar: profile?.avatar,
    year,
    games: rows.length,
    wins,
    draws,
    losses,
    winRate: rows.length ? wins / rows.length : 0,
    minutes: Math.round(seconds / 60),
    moves,
    timeClasses,
    favoriteTimeClass,
    winMethods,
    openings,
    firstMoveWhite,
    ratings,
    ratingSeries,
    monthly,
    weakOpenings,
    byColor,
    nemesis,
    openingBoards,
    busiestDay,
    activeDays: perDay.size,
    topHour,
    nightShare: rows.length ? night / rows.length : 0,
    rivals,
    bestWin,
    longestStreak,
    bestAccuracy,
    avgAccuracy,
    longestGame,
    fastestMate,
    persona: { name: '', line: '' },
  }
  stats.persona = persona(stats, rows.filter((r) => r.outcome === 'win' && r.opp.result === 'timeout').length)
  return stats
}

/** A one-word read of the year, like a listening personality. First matching rule wins. */
function persona(s: WrappedStats, flagWins: number): Persona {
  const share = (tc: string) => (s.timeClasses.find((t) => t.name === tc)?.count ?? 0) / Math.max(1, s.games)
  if (s.games >= 2000) return { name: 'The Grinder', line: 'Some people play chess. You live in it.' }
  if (share('bullet') > 0.5) return { name: 'The Speed Demon', line: 'Why think for ten seconds when one will do.' }
  if (s.nightShare > 0.35) return { name: 'The Night Owl', line: 'Your best ideas arrive after 10 PM.' }
  if (s.wins > 0 && flagWins / s.wins > 0.25) return { name: 'The Flagger', line: 'The clock is a piece too. You play it well.' }
  if (s.games > 0 && s.draws / s.games > 0.12) return { name: 'The Diplomat', line: 'Half a point is still a point to you.' }
  if (share('daily') > 0.4) return { name: 'The Correspondent', line: 'Patient. Deliberate. One move a day.' }
  if (s.winMethods[0]?.name === 'Checkmate') return { name: 'The Finisher', line: 'You don’t wait for resignations.' }
  if (share('rapid') > 0.5) return { name: 'The Strategist', line: 'Ten minutes, a plan, and no panic.' }
  return { name: 'The All-Rounder', line: 'Any clock, any opening, any time.' }
}
