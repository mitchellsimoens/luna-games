export const PIECE_IDS = ['two', 'three', 'bend', 'four', 'block', 'five'] as const
export type PieceId = (typeof PIECE_IDS)[number]
export type Turn = 0 | 1 | 2 | 3
type Square = readonly [x: number, y: number]

/** The squares of each piece before turning, starting at 0,0. */
export const SHAPES: Readonly<Record<PieceId, readonly Square[]>> = {
  two: [[0, 0], [1, 0]],
  three: [[0, 0], [1, 0], [2, 0]],
  bend: [[0, 0], [0, 1], [1, 1]],
  four: [[0, 0], [1, 0], [2, 0], [3, 0]],
  block: [[0, 0], [1, 0], [0, 1], [1, 1]],
  five: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]],
}

/** A piece on a board. x,y is the top left corner of the box around it, after turning. */
export interface Placement {
  id: PieceId
  x: number
  y: number
  turn: Turn
}

/** Quarter turns clockwise, moved back so the box starts at 0,0. */
export function turnedShape(id: PieceId, turn: Turn): Square[] {
  let squares: Square[] = [...SHAPES[id]]
  for (let i = 0; i < turn; i++) {
    const height = Math.max(...squares.map(([, y]) => y))
    squares = squares.map(([x, y]) => [height - y, x])
  }
  return squares
}

/** Width and height of the box around a turned piece. */
export function boxOf(id: PieceId, turn: Turn): { w: number; h: number } {
  const squares = turnedShape(id, turn)
  return { w: Math.max(...squares.map(([x]) => x)) + 1, h: Math.max(...squares.map(([, y]) => y)) + 1 }
}

/** The board squares a piece covers, or null when part of it is off the board. */
export function cellsOf(p: Placement, size: number): number[] | null {
  if (!Number.isInteger(p.x) || !Number.isInteger(p.y)) return null
  const squares = turnedShape(p.id, p.turn).map(([x, y]) => [x + p.x, y + p.y] as const)
  if (squares.some(([x, y]) => x < 0 || y < 0 || x >= size || y >= size)) return null
  return squares.map(([x, y]) => y * size + x)
}
