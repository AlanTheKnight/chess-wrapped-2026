import { Chess } from 'chess.js'

export interface BoardPosition {
  /** 8 ranks from the 8th down; each square is a piece like "wn" / "bk" or null. */
  squares: (string | null)[][]
  /** Squares of the last move, like ["e2", "e4"], or null at the start. */
  last: [string, string] | null
  /** Whether the position ended in checkmate. */
  mate: boolean
}

/** Replays SAN moves. Returns null if any move is illegal, so callers can drop the page. */
export function positionAfter(moves: string[], upTo = moves.length): BoardPosition | null {
  const chess = new Chess()
  let last: [string, string] | null = null
  try {
    for (const san of moves.slice(0, upTo)) {
      const m = chess.move(san)
      last = [m.from, m.to]
    }
  } catch {
    return null
  }
  return {
    squares: chess.board().map((rank) => rank.map((sq) => (sq ? sq.color + sq.type : null))),
    last,
    mate: chess.isCheckmate(),
  }
}
