import type { BoardPosition } from '../lib/board'

// Solid glyphs for both sides; the text variation selector keeps iOS from turning them into emoji.
const GLYPH: Record<string, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
const FILES = 'abcdefgh'

/** A static chessboard tinted with the page's key colour. Squares are 10 units; the SVG scales to `size`. */
export function Board({ position, size, label, flip = false }: { position: BoardPosition; size: number; label: string; flip?: boolean }) {
  const hot = new Set(position.last ?? [])
  return (
    <svg
      className="board"
      viewBox="0 0 80 80"
      width={size}
      height={size}
      role="img"
      aria-label={label}
    >
      {position.squares.map((rank, y) =>
        rank.map((piece, x) => {
          const sq = FILES[x] + (8 - y)
          const light = (x + y) % 2 === 0
          // Seen from Black's side the board is rotated 180°.
          const dx = flip ? 7 - x : x
          const dy = flip ? 7 - y : y
          return (
            <g key={sq}>
              <rect
                x={dx * 10}
                y={dy * 10}
                width={10}
                height={10}
                style={{ fill: light ? 'var(--board-light)' : 'var(--board-dark)' }}
              />
              {hot.has(sq) && <rect x={dx * 10} y={dy * 10} width={10} height={10} fill="#fff" opacity={0.32} />}
              {piece && (
                <text
                  x={dx * 10 + 5}
                  y={dy * 10 + 8}
                  textAnchor="middle"
                  fontSize={9.2}
                  className={piece[0] === 'w' ? 'piece piece--w' : 'piece piece--b'}
                >
                  {GLYPH[piece[1]]}&#xFE0E;
                </text>
              )}
            </g>
          )
        }),
      )}
    </svg>
  )
}
