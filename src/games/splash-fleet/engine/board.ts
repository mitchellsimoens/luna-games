import { pick, type Rng } from '../../../platform/play/rng'
import { boxOf, cellsOf, type PieceId, type Placement, type Turn } from './shapes'

/** `found`: part of a piece that is completely found. `clear`: empty for sure, because it is next to one. */
export const MARKS = ['unknown', 'splash', 'hit', 'found', 'clear'] as const
export type Mark = (typeof MARKS)[number]

export interface Board {
  size: number
  pieces: readonly Placement[]
  marks: readonly Mark[]
}

/** Everything the other side may know about a board. */
export interface View {
  size: number
  marks: readonly Mark[]
  /** Pieces still to be found. */
  left: readonly PieceId[]
}

export interface Hit {
  cell: number
  kind: 'splash' | 'hit' | 'found'
  /** Which piece, once all of it is found. */
  piece?: PieceId
}

export const TURNS: readonly Turn[] = [0, 1, 2, 3]

export const emptyBoard = (size: number, pieces: readonly Placement[]): Board => ({
  size,
  pieces,
  marks: Array.from({ length: size * size }, () => 'unknown' as const),
})

/** The up to eight squares touching a square, corners included. */
export function around(cell: number, size: number): number[] {
  const x = cell % size
  const y = Math.floor(cell / size)
  const out: number[] = []
  for (let ny = Math.max(0, y - 1); ny <= Math.min(size - 1, y + 1); ny++)
    for (let nx = Math.max(0, x - 1); nx <= Math.min(size - 1, x + 1); nx++)
      if (nx !== x || ny !== y) out.push(ny * size + nx)
  return out
}

/** The up to four squares sharing a side with a square. */
export const beside = (cell: number, size: number): number[] =>
  around(cell, size).filter((c) => c % size === cell % size || Math.floor(c / size) === Math.floor(cell / size))

export const bigSplashCells = (cell: number, size: number): number[] => [cell, ...beside(cell, size)]

/** On the board and not touching any of the others. */
export function canPlace(size: number, others: readonly Placement[], p: Placement): boolean {
  const cells = cellsOf(p, size)
  if (!cells) return false
  const taken = new Set(others.flatMap((o) => cellsOf(o, size) ?? []))
  return cells.every((c) => !taken.has(c) && around(c, size).every((n) => !taken.has(n)))
}

/** Every way one piece fits on an empty board. */
export function allPlacements(id: PieceId, size: number): Placement[] {
  // A straight piece looks the same after half a turn, and a block after any turn.
  const turns = id === 'bend' ? TURNS : id === 'block' ? TURNS.slice(0, 1) : TURNS.slice(0, 2)
  return turns.flatMap((turn) => {
    const { w, h } = boxOf(id, turn)
    const out: Placement[] = []
    for (let y = 0; y + h <= size; y++) for (let x = 0; x + w <= size; x++) out.push({ id, x, y, turn })
    return out
  })
}

const FLEET_TRIES = 500

/** A legal fleet anywhere on the board. Biggest pieces go first; a dead end starts again. */
export function randomFleet(size: number, ids: readonly PieceId[], rng: Rng): Placement[] {
  const order = [...ids].reverse()
  for (let attempt = 0; attempt < FLEET_TRIES; attempt++) {
    const fleet: Placement[] = []
    for (const id of order) {
      const options = allPlacements(id, size).filter((p) => canPlace(size, fleet, p))
      if (options.length === 0) break
      fleet.push(pick(rng, options))
    }
    if (fleet.length === ids.length) return fleet.reverse()
  }
  throw new Error(`No room for ${ids.join(', ')} on a board of ${size}`)
}

/** The fleet with one piece somewhere else, or null when it does not fit there. */
export function movePiece(fleet: readonly Placement[], size: number, to: Placement): Placement[] | null {
  const others = fleet.filter((p) => p.id !== to.id)
  return canPlace(size, others, to) ? fleet.map((p) => (p.id === to.id ? to : p)) : null
}

const NUDGES = [-2, -1, 0, 1, 2]
  .flatMap((dx) => [-2, -1, 0, 1, 2].map((dy) => ({ dx, dy })))
  .sort((a, b) => Math.abs(a.dx) + Math.abs(a.dy) - Math.abs(b.dx) - Math.abs(b.dy))

/** Turns a piece where it is, or as close by as it fits. */
export function turnPiece(fleet: readonly Placement[], size: number, id: PieceId): Placement[] | null {
  const piece = fleet.find((p) => p.id === id)
  if (!piece) return null
  for (let quarter = 1; quarter < 4; quarter++) {
    const turn = ((piece.turn + quarter) % 4) as Turn
    // Half a turn of a straight piece changes nothing anybody can see.
    if (quarter === 2 && id !== 'bend') continue
    for (const { dx, dy } of NUDGES) {
      const next = movePiece(fleet, size, { id, turn, x: piece.x + dx, y: piece.y + dy })
      if (next) return next
    }
  }
  return null
}

export const pieceAt = (board: Pick<Board, 'size' | 'pieces'>, cell: number): Placement | undefined =>
  board.pieces.find((p) => cellsOf(p, board.size)?.includes(cell))

export const isFound = (board: Board, piece: Placement): boolean =>
  (cellsOf(piece, board.size) ?? []).every((c) => board.marks[c] === 'found')

export const allFound = (board: Board): boolean => board.pieces.every((p) => isFound(board, p))

/** One throw at one square, or null when that square is already known. */
export function shoot(board: Board, cell: number): (Hit & { board: Board }) | null {
  if (board.marks[cell] !== 'unknown') return null
  const piece = pieceAt(board, cell)
  const set = (changes: ReadonlyMap<number, Mark>): Board => ({
    ...board,
    marks: board.marks.map((m, c) => changes.get(c) ?? m),
  })
  if (!piece) return { cell, kind: 'splash', board: set(new Map([[cell, 'splash']])) }

  const cells = cellsOf(piece, board.size) ?? []
  if (!cells.every((c) => c === cell || board.marks[c] === 'hit'))
    return { cell, kind: 'hit', board: set(new Map([[cell, 'hit']])) }

  const changes = new Map<number, Mark>()
  for (const c of cells) for (const n of around(c, board.size)) if (board.marks[n] === 'unknown') changes.set(n, 'clear')
  for (const c of cells) changes.set(c, 'found')
  return { cell, kind: 'found', piece: piece.id, board: set(changes) }
}

export const viewOf = (board: Board): View => ({
  size: board.size,
  marks: board.marks,
  left: board.pieces.filter((p) => !isFound(board, p)).map((p) => p.id),
})
