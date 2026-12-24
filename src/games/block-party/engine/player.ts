import type { Rng } from '../../../platform/play/rng'
import { LEVELS, place, spots, type Game, type Move } from './game'
import { shapeOf } from './shapes'

/**
 * A scripted player, to tune the levels. It clears a line when it sees one, and otherwise puts a
 * block snugly against others. `care` (0 to 1) is how often it looks at all; else it drops blocks anywhere.
 */
export function nextMove(game: Game, care: number, rng: Rng): Move | null {
  const { size } = LEVELS[game.level]
  const options = game.hand.flatMap((id, slot) =>
    id === null ? [] : spots(game.cells, size, shapeOf(id)).map((at) => ({ slot, at })),
  )
  if (options.length === 0) return null
  if (rng() >= care) {
    const any = options[Math.floor(rng() * options.length)]
    return place(game, any.slot, any.at)
  }
  let best: { move: Move; worth: number } | null = null
  for (const { slot, at } of options) {
    const move = place(game, slot, at)
    if (!move) continue
    let touching = 0
    for (const c of move.placed)
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const [x, y] = [(c % size) + dx, Math.floor(c / size) + dy]
        if (x < 0 || y < 0 || x >= size || y >= size || game.cells[y * size + x] !== 0) touching++
      }
    const worth = move.points * 2 + touching / move.placed.length + rng() * 0.5
    if (!best || worth > best.worth) best = { move, worth }
  }
  return best?.move ?? null
}

/** Plays a round to its end, or until `limit` moves. */
export function playOut(game: Game, care: number, rng: Rng, limit = 400): Game {
  let now = game
  while (now.status === 'playing' && now.moves < limit) {
    const move = nextMove(now, care, rng)
    if (!move) return now
    now = move.game
  }
  return now
}
