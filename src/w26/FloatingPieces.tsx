import type { CSSProperties } from 'react'
import { rng, scatter } from '../lib/pieces'

const hit = (x: number, y: number, r: number, l: number, t: number, rr: number, b: number) =>
  x + r > l && x - r < rr && y + r > t && y - r < b

// One layout for the whole app (laid out on the 402 x 874 frame, placed in percent), so the pieces sit in the same
// spots on every page. They keep to the edges, away from the middle where the text and charts are.
const LAYOUT = (() => {
  const pieces = scatter('chess-wrapped', {
    width: 402, height: 874, count: 16, size: [22, 50], gap: 22, opacity: [0.07, 0.14],
    blocked: (x, y, r) => hit(x, y, r, 72, 190, 330, 690),
  })
  const rand = rng('chess-wrapped:float')
  return pieces.map((p) => ({
    glyph: p.glyph,
    style: {
      left: `${(p.x / 402) * 100}%`,
      top: `${(p.y / 874) * 100}%`,
      fontSize: p.size,
      opacity: p.opacity,
      '--r': `${p.rotate}deg`,
      '--dr': `${(rand() - 0.5) * 24}deg`,
      '--dx': `${(rand() - 0.5) * 24}px`,
      '--dy': `${-8 - rand() * 18}px`,
      animationDuration: `${8 + rand() * 8}s`,
      animationDelay: `${-rand() * 16}s`,
    } as CSSProperties,
  }))
})()

/** Faint chess pieces drifting slowly behind a page's content. */
export function FloatingPieces() {
  return (
    <div className="story__pieces" aria-hidden="true">
      {LAYOUT.map((p, i) => (
        <span key={i} style={p.style}>{p.glyph}</span>
      ))}
    </div>
  )
}
