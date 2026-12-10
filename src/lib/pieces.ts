// Faint chess-piece glyphs scattered at seeded random spots: behind the app's pages and around the card in the
// saved image.

/** Solid glyphs; the text variation selector keeps iOS from turning them into emoji. */
export const PIECES = { king: '♚', queen: '♛', rook: '♜', bishop: '♝', knight: '♞', pawn: '♟' } as const

export interface Piece {
  x: number
  y: number
  size: number
  rotate: number
  opacity: number
  glyph: string
}

/** Small deterministic PRNG (mulberry32), so the same seed always scatters pieces the same way. */
export function rng(seed: string) {
  let a = 0
  for (let i = 0; i < seed.length; i++) a = Math.imul(a ^ seed.charCodeAt(i), 2654435761)
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface ScatterOptions {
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
export function scatter(seed: string, o: ScatterOptions): Piece[] {
  const rand = rng(seed.toLowerCase())
  const glyphs = Object.values(PIECES)
  const out: Piece[] = []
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
