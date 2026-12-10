import type { WrappedStats } from '../lib/stats'

export interface CardStat {
  label: string
  value: string
}

const fmt = (n: number) => n.toLocaleString('en-US')
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** The six numbers printed on the player card, shared by the on-screen card and the saved image. */
export function cardStats(s: WrappedStats): CardStat[] {
  return [
    { label: 'Games', value: fmt(s.games) },
    { label: 'Win rate', value: `${Math.round(s.winRate * 100)}%` },
    s.ratings
      ? { label: `Peak ${s.ratings.timeClass}`, value: fmt(s.ratings.peak) }
      : { label: 'Wins', value: fmt(s.wins) },
    { label: 'Hours', value: fmt(Math.round(s.minutes / 60)) },
    { label: 'Streak', value: String(s.longestStreak) },
    { label: 'Favorite', value: cap(s.favoriteTimeClass) },
  ]
}

/** The site logo (public/favicon.svg): a lilac disc with this knight on a 32-unit box. */
export const LOGO_KNIGHT =
  'M11 25h11v-2.2c0-2.5-1-4.300-2.200-6.300 1.700.4 3 .1 3.700-1.100l-4.700-7.300C17.500 6.900 15.600 6 13.800 6l-.6 2.200-2.100 1.600-1.900 4.800 1.700 1 2.900-2.300 1.400.3c-1.900 2.200-3.200 4.600-4.200 7.200z'

/** Solid glyphs; the text variation selector keeps iOS from turning them into emoji. */
const PIECES = { king: '♚', queen: '♛', rook: '♜', bishop: '♝', knight: '♞', pawn: '♟' } as const

const PERSONA_PIECE: Record<string, keyof typeof PIECES> = {
  'The Grinder': 'rook',
  'The Speed Demon': 'knight',
  'The Night Owl': 'bishop',
  'The Flagger': 'pawn',
  'The Diplomat': 'king',
  'The Correspondent': 'rook',
  'The Finisher': 'queen',
  'The Strategist': 'bishop',
  'The All-Rounder': 'king',
}

/** The chess piece that stands for a persona, shown as a badge on the avatar ring. */
export function personaPiece(persona: string): { name: string; glyph: string } {
  const name = PERSONA_PIECE[persona] ?? 'knight'
  return { name, glyph: PIECES[name] + '︎' }
}

export interface CardPiece {
  x: number
  y: number
  size: number
  rotate: number
  opacity: number
  glyph: string
}

/** Small deterministic PRNG (mulberry32), so a player always gets the same scatter of pieces. */
function rng(seed: string) {
  let a = 0
  for (let i = 0; i < seed.length; i++) a = Math.imul(a ^ seed.charCodeAt(i), 2654435761)
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface ScatterOptions {
  width: number
  height: number
  count: number
  /** Smallest and largest piece size. */
  size: [number, number]
  /** Minimum space between two pieces. */
  gap: number
  opacity: [number, number]
  /** True where a piece of radius r centred on (x, y) would cover something. */
  blocked: (x: number, y: number, r: number) => boolean
}

/** Faint pieces at seeded random spots, so the same seed always gives the same layout. */
function scatter(seed: string, o: ScatterOptions): CardPiece[] {
  const rand = rng(seed.toLowerCase())
  const glyphs = Object.values(PIECES)
  const out: CardPiece[] = []
  for (let tries = 0; out.length < o.count && tries < o.count * 40; tries++) {
    const size = o.size[0] + rand() * (o.size[1] - o.size[0])
    const r = size / 2
    const x = r + rand() * (o.width - size)
    const y = r + rand() * (o.height - size)
    if (o.blocked(x, y, r)) continue
    if (out.some((p) => Math.hypot(p.x - x, p.y - y) < (p.size + size) / 2 + o.gap)) continue
    out.push({
      x, y, size,
      rotate: (rand() - 0.5) * 50,
      opacity: o.opacity[0] + rand() * (o.opacity[1] - o.opacity[0]),
      glyph: glyphs[Math.floor(rand() * glyphs.length)] + '\uFE0E',
    })
  }
  return out
}

/**
 * Bigger faint pieces over the background of the 1080 x 1920 share image, around the card (`card` is its box) and
 * away from the heading above it and the text below it.
 */
export function backdropPieces(seed: string, card: { x: number; y: number; w: number; h: number }): CardPiece[] {
  const hit = (x: number, y: number, r: number, l: number, t: number, rr: number, b: number) =>
    x + r > l && x - r < rr && y + r > t && y - r < b
  return scatter(seed + ':backdrop', {
    width: 1080, height: 1920, count: 24, size: [44, 110], gap: 36, opacity: [0.07, 0.15],
    blocked: (x, y, r) =>
      hit(x, y, r, card.x - 24, card.y - 24, card.x + card.w + 24, card.y + card.h + 24) ||
      hit(x, y, r, 230, 260, 850, 345) || // "Chess Wrapped 2026"
      hit(x, y, r, 120, card.y + card.h + 50, 960, card.y + card.h + 310), // persona, line, site and credit
  })
}
