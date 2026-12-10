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
