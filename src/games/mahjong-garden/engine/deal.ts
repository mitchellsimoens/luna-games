import type { Rng } from '../../../platform/play/rng'
import { freeTiles, without, type Board, type There } from './board'

const TRIES = 60

export function shuffled<T>(rng: Rng, items: readonly T[]): T[] {
  const list = [...items]
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

/**
 * Puts pictures on the tiles so that all of them can be cleared: it clears the board first, two free
 * tiles at a time, and gives each two the same picture. `pairs` has one picture for every two tiles.
 * Null when the tiles lie so that nobody could clear them, like two on top of each other.
 */
export function deal(board: Board, there: There, pairs: readonly number[], rng: Rng): readonly number[] | null {
  for (let i = 0; i < TRIES; i++) {
    const kinds = there.map(() => -1)
    let left = there
    let fits = true
    for (const kind of shuffled(rng, pairs)) {
      const free = shuffled(rng, freeTiles(board, left))
      if (free.length < 2) {
        fits = false
        break
      }
      const [a, b] = free
      kinds[a] = kinds[b] = kind
      left = without(left, a, b)
    }
    if (fits) return kinds
  }
  return null
}
