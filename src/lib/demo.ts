// Synthetic games for the demo: no network, deterministic, shaped like the chess.com API.
import type { Game, Profile, TimeClass } from './chesscom'

export const DEMO_USER = 'knightrider_demo'

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// [chess.com slug, first move, first eight plies]. The rest of a demo game is filler: boards only
// ever replay the opening line (and the one real mate injected at the end of demoGames).
const OPENINGS = [
  ['Sicilian-Defense-Najdorf-Variation', 'e4', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6'],
  ['Italian-Game-Two-Knights-Defense', 'e4', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5'],
  ['Queens-Gambit-Declined', 'd4', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7'],
  ['London-System', 'd4', 'd4 d5 Bf4 Nf6 e3 e6 Nf3 c5'],
  ['Caro-Kann-Defense-Advance-Variation', 'e4', 'e4 c6 d4 d5 e5 Bf5 Nf3 e6'],
  ['Ruy-Lopez-Opening-Berlin-Defense', 'e4', 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4'],
  ['Scandinavian-Defense-Mieses-Kotroc-Variation', 'e4', 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6'],
  ['English-Opening', 'c4', 'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5'],
  ['Kings-Indian-Defense', 'd4', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6'],
  ['French-Defense-Advance-Variation', 'e4', 'e4 e6 d4 d5 e5 c5 c3 Nc6'],
] as const
const OPENING_WEIGHTS = [26, 18, 12, 11, 9, 7, 6, 4, 4, 3]

const RIVALS = ['pawnstorm88', 'el_alfil', 'zugzwang_queen', 'castlelong', 'mittens_fan', 'blunderbuss', 'tempo_thief',
  'rookie_mistake', 'fianchetto_fred', 'endgame_ella', 'kibitzer42', 'sac_attack']

const SAN = ['Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O', 'Nf6', 'd3', 'd6', 'Re1', 'a6', 'h3', 'h6', 'Bb3', 'Ba7', 'c3', 'O-O',
  'Nbd2', 'Re8', 'Nf1', 'Be6', 'Ng3', 'Qd7', 'Bxe6', 'Qxe6', 'Qb3', 'Qxb3', 'axb3', 'Rab8', 'Be3', 'Bxe3', 'Rxe3', 'Kf8']

function weighted<T>(r: () => number, items: readonly T[], weights: number[]): T {
  const total = weights.reduce((a, b) => a + b, 0)
  let x = r() * total
  for (let i = 0; i < items.length; i++) if ((x -= weights[i]) < 0) return items[i]
  return items[items.length - 1]
}

function clock(s: number) {
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = (s % 60).toFixed(1)
  return `${h}:${String(m).padStart(2, '0')}:${sec.padStart(4, '0')}`
}

export function demoProfile(): Profile {
  return { username: DEMO_USER, name: 'Demo Player' }
}

export function demoGames(year: number): Game[] {
  const r = rng(2026)
  const games: Game[] = []
  const now = new Date()
  const end = now.getFullYear() === year ? now.getTime() : new Date(year, 11, 31, 23).getTime()
  let t = new Date(year, 0, 1, 9).getTime()
  const ratings: Record<TimeClass, number> = { bullet: 1180, blitz: 1310, rapid: 1420, daily: 1350 }

  while (t < end) {
    // Sessions: bursts of games, mostly evenings, some late nights.
    const day = new Date(t)
    const sessionHour = weighted(r, [8, 12, 18, 20, 21, 22, 23, 0], [1, 2, 3, 5, 6, 6, 5, 3])
    day.setHours(sessionHour, Math.floor(r() * 60))
    const binge = r() < 0.04
    const n = binge ? 25 + Math.floor(r() * 20) : 1 + Math.floor(r() * 7)
    let at = day.getTime()
    for (let i = 0; i < n && at < end; i++) {
      const tc = weighted(r, ['blitz', 'bullet', 'rapid', 'daily'] as TimeClass[], [62, 20, 15, 3])
      const control = tc === 'bullet' ? '60' : tc === 'blitz' ? (r() < 0.6 ? '180+2' : '300') : tc === 'rapid' ? '600' : '1/86400'
      const base = control.includes('/') ? 0 : +control.split('+')[0]
      const inc = +(control.split('+')[1] ?? 0)
      const meWhite = r() < 0.5
      const opening = weighted(r, OPENINGS, OPENING_WEIGHTS)
      const oppRating = Math.round(ratings[tc] + (r() - 0.5) * 220)
      const edge = (ratings[tc] - oppRating) / 400
      const roll = r()
      const pWin = 0.5 + edge * 0.5 + 0.03
      const weak = opening[0].startsWith('Caro') || opening[0].startsWith('French') ? 0.18 : 0
      const outcome = roll < pWin - 0.03 - weak ? 'win' : roll < pWin + 0.03 - weak ? 'draw' : 'loss'
      const delta = outcome === 'win' ? 8 : outcome === 'loss' ? -8 : 0
      ratings[tc] = Math.max(600, ratings[tc] + delta + Math.round((r() - 0.45) * 4))

      const plies = 18 + Math.floor(r() * 90)
      const method = weighted(r, ['resigned', 'checkmated', 'timeout', 'abandoned'], [52, 24, 20, 4])
      const drawCode = weighted(r, ['agreed', 'repetition', 'stalemate', 'insufficient'], [4, 3, 1, 2])
      const myResult = outcome === 'win' ? 'win' : outcome === 'draw' ? drawCode : method
      const oppResult = outcome === 'win' ? method : outcome === 'draw' ? drawCode : 'win'

      const line = opening[2].split(' ')
      const moves: string[] = []
      const clocks = [base, base]
      for (let p = 0; p < plies; p++) {
        const side = p % 2
        if (base) clocks[side] = Math.max(0.1, clocks[side] + inc - (base / 45) * (0.3 + r() * 1.4))
        const san = p < 8 ? line[p] : SAN[(p + Math.floor(r() * 4)) % SAN.length]
        const num = side === 0 ? `${p / 2 + 1}. ` : ''
        moves.push(`${num}${san}${base ? ` {[%clk ${clock(clocks[side])}]}` : ''}`)
      }
      const pgn = `[Event "Live Chess"]\n[Site "Chess.com"]\n\n${moves.join(' ')} *`
      const opp = RIVALS[Math.floor(Math.pow(r(), 2.2) * RIVALS.length)]
      const me = { username: DEMO_USER, rating: ratings[tc], result: myResult }
      const them = { username: opp, rating: oppRating, result: oppResult }
      const hasAcc = r() < 0.25
      const myAcc = Math.round((62 + r() * 30 + (outcome === 'win' ? 5 : 0)) * 10) / 10
      const theirAcc = Math.round((58 + r() * 32) * 10) / 10

      at += (base ? base * 1.6 + 30 : 3600) * 1000
      games.push({
        url: `https://www.chess.com/game/live/${100000000 + games.length}`,
        pgn,
        time_control: control,
        time_class: tc,
        end_time: Math.floor(at / 1000),
        rated: r() < 0.93,
        rules: 'chess',
        eco: `https://www.chess.com/openings/${opening[0]}`,
        accuracies: hasAcc ? { white: meWhite ? myAcc : theirAcc, black: meWhite ? theirAcc : myAcc } : undefined,
        white: meWhite ? me : them,
        black: meWhite ? them : me,
      })
    }
    // Skip ahead 0–3 days.
    t += (0.5 + Math.floor(r() * 3)) * 86400000
  }
  // One real game that ends in checkmate, so the demo can show a genuine final position.
  const mateAt = games[Math.floor(games.length * 0.4)]?.end_time ?? Math.floor(end / 2000)
  games.push({
    url: 'https://www.chess.com/game/live/100999999',
    pgn: '[Event "Live Chess"]\n[Site "Chess.com"]\n\n1. e4 {[%clk 0:03:00]} 1... e5 {[%clk 0:03:00]} 2. Bc4 {[%clk 0:02:58]} 2... Nc6 {[%clk 0:02:57]} 3. Qh5 {[%clk 0:02:56]} 3... Nf6 {[%clk 0:02:55]} 4. Qxf7# {[%clk 0:02:54]} 1-0',
    time_control: '180',
    time_class: 'blitz',
    end_time: mateAt,
    rated: false,
    rules: 'chess',
    eco: 'https://www.chess.com/openings/Bishops-Opening',
    white: { username: DEMO_USER, rating: 1480, result: 'win' },
    black: { username: 'tempo_thief', rating: 1470, result: 'checkmated' },
  })
  return games.filter((g) => g.end_time * 1000 < end).sort((a, b) => a.end_time - b.end_time)
}
