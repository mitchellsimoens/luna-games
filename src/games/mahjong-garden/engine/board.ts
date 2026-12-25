import { SHAPES, type LevelId, type Shape } from './levels'

/** Where a tile lies, in half tiles from the middle, so layers can sit between each other. */
export interface Place {
  x: number
  z: number
  layer: number
}

export interface Board {
  name: string
  places: readonly Place[]
  /** For every tile: which ones lie on it, and which touch its left and its right side. */
  above: readonly (readonly number[])[]
  left: readonly (readonly number[])[]
  right: readonly (readonly number[])[]
}

export function boardOf({ name, layers }: Shape): Board {
  const places = layers.flatMap((lines, layer) =>
    lines.flatMap((line, row) => [...line].flatMap((c, column): Place[] => (c === 'X' ? [{ x: 2 * column - (line.length - 1), z: 2 * row - (lines.length - 1), layer }] : []))),
  )
  const near = (test: (a: Place, b: Place) => boolean) => places.map((a) => places.flatMap((b, i) => (Math.abs(a.z - b.z) < 2 && test(a, b) ? [i] : [])))
  return {
    name, places,
    above: near((a, b) => b.layer === a.layer + 1 && Math.abs(a.x - b.x) < 2),
    left: near((a, b) => b.layer === a.layer && b.x === a.x - 2),
    right: near((a, b) => b.layer === a.layer && b.x === a.x + 2),
  }
}

const boards = new Map<Shape, Board>()
/** The board for a seed: the shapes of a level take turns. */
export function boardFor(level: LevelId, seed: number): Board {
  const shape = SHAPES[level][seed % SHAPES[level].length]
  const known = boards.get(shape)
  if (known) return known
  const board = boardOf(shape)
  boards.set(shape, board)
  return board
}

/** Which tiles are still there. */
export type There = readonly boolean[]

/** Nothing on top, and the left or the right side open. */
export function isFree({ above, left, right }: Board, there: There, tile: number): boolean {
  const gone = (i: number) => !there[i]
  return there[tile] && above[tile].every(gone) && (left[tile].every(gone) || right[tile].every(gone))
}
export const freeTiles = (board: Board, there: There): number[] => there.flatMap((_, i) => (isFree(board, there, i) ? [i] : []))
export const without = (there: There, ...tiles: readonly number[]): There => there.map((t, i) => t && !tiles.includes(i))
