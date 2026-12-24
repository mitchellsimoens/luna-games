import { createRng, pick, type Rng } from '../../../platform/play/rng'
import { FAMILIES, paintOf, shapeOf, shapesOf, type Family, type Shape } from './shapes'

export const LEVEL_IDS = ['easy', 'medium', 'hard', 'expert'] as const
export type LevelId = (typeof LEVEL_IDS)[number]
export const HAND = 3

interface Level {
  size: number
  /** How much of the board is filled at the start, 0 to 1. */
  filled: number
  /** How often each family comes. Families left out never do. */
  weights: Readonly<Partial<Record<Family, number>>>
  /** all: the three always fit in some order. one: at least one of them fits. */
  help: 'all' | 'one' | 'none'
  /** The first threes always fit in some order, so nobody is stuck right away. */
  gentle: number
}

export const LEVELS: Readonly<Record<LevelId, Level>> = {
  easy: { size: 8, filled: 0.12, help: 'all', gentle: 1, weights: { one: 2, two: 4, three: 4, corner: 4, square: 3, four: 2, tee: 1, hook: 1 } },
  medium: { size: 8, filled: 0.33, help: 'one', gentle: 4, weights: { one: 2, two: 3, three: 4, corner: 4, square: 3, four: 3, hook: 3, tee: 2, zig: 2, five: 1, brick: 1 } },
  hard: { size: 8, filled: 0.45, help: 'one', gentle: 6, weights: { one: 1, two: 2, three: 3, corner: 3, square: 3, four: 3, hook: 3, tee: 3, zig: 3, five: 2, bigCorner: 2, brick: 2, bigSquare: 1 } },
  expert: { size: 7, filled: 0.4, help: 'none', gentle: 3, weights: { one: 1, two: 2, three: 3, corner: 3, square: 3, four: 3, hook: 3, tee: 3, zig: 3, five: 2, bigCorner: 2, brick: 2, bigSquare: 1 } },
}

export type Cells = readonly number[]
export type Hand = readonly (string | null)[]

export interface Game {
  level: LevelId
  seed: number
  cells: Cells
  /** The waiting blocks; null once placed. */
  hand: Hand
  /** How many threes have come. With the seed it decides the next three. */
  deals: number
  score: number
  lines: number
  moves: number
  /** Clearing moves in a row. */
  streak: number
  status: 'playing' | 'over'
}

export interface Lines {
  rows: readonly number[]
  columns: readonly number[]
}

export interface Move {
  game: Game
  /** The squares the block went onto. */
  placed: readonly number[]
  paint: number
  cleared: Lines
  /** What lay on the cleared squares. */
  swept: readonly { cell: number; paint: number }[]
  points: number
  multiplier: number
}

const MAX_STREAK = 5
const LINE_POINTS = 10
const TRIES = 60
/** In how many places each of the gentle first blocks fits, so one careless move does not end a round. */
const ROOMY = 5

/** The squares a block covers there, or null when it does not fit. */
export function fits(cells: Cells, size: number, shape: Shape, x: number, y: number): number[] | null {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x + shape.w > size || y + shape.h > size) return null
  const covered = shape.cells.map(([cx, cy]) => (y + cy) * size + x + cx)
  return covered.every((c) => cells[c] === 0) ? covered : null
}

export interface Spot {
  x: number
  y: number
}

/** Everywhere a block fits. */
export function spots(cells: Cells, size: number, shape: Shape): Spot[] {
  const found: Spot[] = []
  for (let y = 0; y + shape.h <= size; y++)
    for (let x = 0; x + shape.w <= size; x++) if (fits(cells, size, shape, x, y)) found.push({ x, y })
  return found
}

export const fitsSomewhere = (cells: Cells, size: number, shape: Shape): boolean => spots(cells, size, shape).length > 0

/** Where a block goes when a square is tapped: with its first part there, or else with any part there. */
export function spotCovering(cells: Cells, size: number, shape: Shape, cell: number): Spot | null {
  for (const [cx, cy] of shape.cells) {
    const [x, y] = [(cell % size) - cx, Math.floor(cell / size) - cy]
    if (fits(cells, size, shape, x, y)) return { x, y }
  }
  return null
}

const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i)

export function fullLines(cells: Cells, size: number): Lines {
  const all = range(size)
  return {
    rows: all.filter((y) => all.every((x) => cells[y * size + x] !== 0)),
    columns: all.filter((x) => all.every((y) => cells[y * size + x] !== 0)),
  }
}

export const cellsIn = ({ rows, columns }: Lines, size: number): number[] =>
  range(size * size).filter((c) => rows.includes(Math.floor(c / size)) || columns.includes(c % size))

/** The board with a block on it, and the lines that makes full. */
export function preview(cells: Cells, size: number, shape: Shape, { x, y }: Spot): { cells: Cells; covered: number[]; lines: Lines } | null {
  const covered = fits(cells, size, shape, x, y)
  if (!covered) return null
  const paint = paintOf(shape)
  const next = cells.map((c, i) => (covered.includes(i) ? paint : c))
  return { cells: next, covered, lines: fullLines(next, size) }
}

const sweep = (cells: Cells, size: number, lines: Lines): Cells => {
  const gone = new Set(cellsIn(lines, size))
  return gone.size === 0 ? cells : cells.map((c, i) => (gone.has(i) ? 0 : c))
}

/** Whether these blocks can all be placed, in some order and somewhere. */
export function allFit(cells: Cells, size: number, shapes: readonly Shape[]): boolean {
  if (shapes.length === 0) return true
  return shapes.some((shape, i) => {
    const rest = shapes.filter((_, j) => j !== i)
    return spots(cells, size, shape).some((at) => {
      const after = preview(cells, size, shape, at)
      return after !== null && allFit(sweep(after.cells, size, after.lines), size, rest)
    })
  })
}

function draw(level: LevelId, rng: Rng): Shape {
  const { weights } = LEVELS[level]
  const total = FAMILIES.reduce((sum, f) => sum + (weights[f] ?? 0), 0)
  let left = rng() * total
  const family = FAMILIES.find((f) => (left -= weights[f] ?? 0) < 0) ?? 'one'
  return pick(rng, shapesOf(family))
}

function deal(level: LevelId, cells: Cells, seed: number, deals: number): Hand {
  const { size, help, gentle } = LEVELS[level]
  const rng = createRng((seed ^ Math.imul(deals + 1, 0x9e3779b1)) >>> 0)
  const kind = deals < gentle ? 'all' : help
  const roomy = (s: Shape) => deals >= gentle || spots(cells, size, s).length >= ROOMY
  const good = (hand: readonly Shape[]) =>
    kind === 'none' ||
    (kind === 'all' ? hand.every(roomy) && allFit(cells, size, hand) : hand.some((s) => fitsSomewhere(cells, size, s)))
  let hand = range(HAND).map(() => draw(level, rng))
  for (let i = 0; i < TRIES && !good(hand); i++) hand = range(HAND).map(() => draw(level, rng))
  // Very full: single blocks always go somewhere, as a board never holds a full line.
  if (!good(hand)) hand = range(HAND).map(() => shapeOf('one-0'))
  return hand.map((s) => s.id)
}

/** A board with some blocks on it already, and no full line. */
function startBoard(level: LevelId, rng: Rng): Cells {
  const { size, filled } = LEVELS[level]
  const goal = Math.round(size * size * filled)
  let cells: Cells = range(size * size).map(() => 0)
  for (let i = 0; i < TRIES * 4; i++) {
    const count = cells.filter((c) => c !== 0).length
    if (count >= goal) break
    const shape = draw(level, rng)
    const places = spots(cells, size, shape)
    if (count + shape.cells.length > goal + 1 || places.length === 0) continue
    const after = preview(cells, size, shape, pick(rng, places))
    if (after && after.lines.rows.length + after.lines.columns.length === 0) cells = after.cells
  }
  return cells
}

export function newGame(level: LevelId, seed: number): Game {
  const cells = startBoard(level, createRng(seed))
  return { level, seed, cells, hand: deal(level, cells, seed, 0), deals: 1, score: 0, lines: 0, moves: 0, streak: 0, status: 'playing' }
}

export const canGoOn = (cells: Cells, size: number, hand: Hand): boolean =>
  hand.some((id) => id !== null && fitsSomewhere(cells, size, shapeOf(id)))

/** Puts a waiting block on the board. Null when the rules do not allow it. */
export function place(game: Game, slot: number, at: Spot): Move | null {
  const id = game.hand[slot]
  if (game.status !== 'playing' || !id) return null
  const { size } = LEVELS[game.level]
  const shape = shapeOf(id)
  const after = preview(game.cells, size, shape, at)
  if (!after) return null

  const cleared = after.lines
  const count = cleared.rows.length + cleared.columns.length
  const multiplier = count === 0 ? 0 : count + Math.min(MAX_STREAK, game.streak)
  const points = shape.cells.length + LINE_POINTS * count * multiplier
  const cells = sweep(after.cells, size, cleared)

  const left = game.hand.map((h, i) => (i === slot ? null : h))
  const empty = left.every((h) => h === null)
  const hand = empty ? deal(game.level, cells, game.seed, game.deals) : left
  return {
    placed: after.covered,
    paint: paintOf(shape),
    cleared,
    swept: cellsIn(cleared, size).map((cell) => ({ cell, paint: after.cells[cell] })),
    points,
    multiplier,
    game: {
      ...game,
      cells,
      hand,
      deals: game.deals + (empty ? 1 : 0),
      score: game.score + points,
      lines: game.lines + count,
      moves: game.moves + 1,
      streak: count > 0 ? game.streak + 1 : 0,
      status: canGoOn(cells, size, hand) ? 'playing' : 'over',
    },
  }
}
