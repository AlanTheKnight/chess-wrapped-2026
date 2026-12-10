import { PIECES, scatter, type Piece } from '../lib/pieces'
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

/**
 * Bigger faint pieces over the background of the 1080 x 1920 share image, around the card (`card` is its box) and
 * away from the heading above it and the text below it.
 */
export function backdropPieces(seed: string, card: { x: number; y: number; w: number; h: number }): Piece[] {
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
