// Just enough PGN reading for the stats we show: clocks, move count and the first move.

export interface PgnFacts {
  /** Remaining clock after each ply, in seconds. Empty for games without clock data. */
  clocks: number[]
  plies: number
  firstMove: string | null
  /** Every move in SAN, in order. */
  moves: string[]
}

const CLOCK = /\[%clk (\d+):(\d+):(\d+(?:\.\d+)?)\]/g

export function readPgn(pgn: string | undefined): PgnFacts {
  if (!pgn) return { clocks: [], plies: 0, firstMove: null, moves: [] }
  const clocks: number[] = []
  for (const m of pgn.matchAll(CLOCK)) clocks.push(+m[1] * 3600 + +m[2] * 60 + +m[3])

  // Movetext starts after the blank line that ends the header block.
  const body = pgn.slice(pgn.search(/\n\s*\n/) + 1)
  const moves = body
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\$\d+/g, ' ')
    .split(/\s+/)
    .filter((t) => t && !/^\d+\.+$/.test(t) && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t))
    .map((t) => t.replace(/^\d+\.+/, ''))
    .filter(Boolean)

  return { clocks, plies: Math.max(moves.length, clocks.length), firstMove: moves[0] ?? null, moves }
}

/** "180+2" -> { base: 180, inc: 2 }. Daily controls ("1/86400") return null. */
export function parseTimeControl(tc: string): { base: number; inc: number } | null {
  if (tc.includes('/')) return null
  const [base, inc] = tc.split('+').map(Number)
  if (!Number.isFinite(base)) return null
  return { base, inc: Number.isFinite(inc) ? inc : 0 }
}

/** Seconds both players spent on their clocks. Null when it cannot be known. */
export function secondsPlayed(tc: string, facts: PgnFacts): number | null {
  const control = parseTimeControl(tc)
  if (!control) return null
  const { clocks } = facts
  if (clocks.length < 2) return null
  let total = 0
  for (const side of [0, 1]) {
    const own = clocks.filter((_, i) => i % 2 === side)
    if (!own.length) continue
    total += Math.max(0, control.base + control.inc * own.length - own[own.length - 1])
  }
  return total
}
