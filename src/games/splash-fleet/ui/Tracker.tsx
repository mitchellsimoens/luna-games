import type { CSSProperties } from 'react'
import type { World } from '../content/worlds'
import { isFound, type Board } from '../engine/board'
import { boxOf, SHAPES } from '../engine/shapes'

/** Who is still hiding on the other side: a little shape for each, and the friend itself once found. */
export function Tracker({ board, world, label }: { board: Board; world: World; label: string }) {
  return (
    <ul className="sf-tracker" aria-label={label}>
      {board.pieces.map((piece) => {
        const found = isFound(board, piece)
        const { name, emoji } = world.friends[piece.id]
        const { w, h } = boxOf(piece.id, 0)
        return (
          <li key={piece.id} data-found={found || undefined}>
            <span className="visually-hidden">
              {name}, {SHAPES[piece.id].length} squares, {found ? 'found' : 'still hiding'}
            </span>
            <span className="sf-shape" aria-hidden="true" style={{ '--w': w, '--h': h } as CSSProperties}>
              {SHAPES[piece.id].map(([x, y]) => (
                <i key={`${x},${y}`} style={{ gridArea: `${y + 1} / ${x + 1}` }} />
              ))}
            </span>
            <span className="sf-tracker-face" aria-hidden="true">{emoji}</span>
          </li>
        )
      })}
    </ul>
  )
}
