/** The rules. Squares count from the top left, row by row; cats fall towards the last row. */

export const COLUMNS = 7
export const ROWS = 6
export const FOUR = 4

export const LEVEL_IDS = ['easy', 'medium', 'hard', 'expert'] as const
export type LevelId = (typeof LEVEL_IDS)[number]
export type Side = 'me' | 'them'
export type Cell = Side | null

/** All there is to know about a match; the board follows from it. */
export interface MatchRecord {
  level: LevelId
  seed: number
  first: Side
  /** The column of every turn so far. */
  columns: readonly number[]
}

export interface Match extends MatchRecord {
  cells: readonly Cell[]
  turn: Side
  status: 'playing' | 'won' | 'lost' | 'draw'
  /** The cats that won: four, or more if one cat finished two rows. */
  line: readonly number[]
}

export const other = (side: Side): Side => (side === 'me' ? 'them' : 'me')

/** Every four squares in a row on the board. */
export const FOURS: readonly (readonly number[])[] = (() => {
  const fours: number[][] = []
  for (let row = 0; row < ROWS; row++)
    for (let column = 0; column < COLUMNS; column++)
      for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
        const [endX, endY] = [column + dx * (FOUR - 1), row + dy * (FOUR - 1)]
        if (endX < 0 || endX >= COLUMNS || endY >= ROWS) continue
        fours.push(Array.from({ length: FOUR }, (_, i) => (row + dy * i) * COLUMNS + column + dx * i))
      }
  return fours
})()

export const newMatch = (level: LevelId, seed: number, first: Side): Match => ({
  level, seed, first, columns: [], cells: Array<Cell>(COLUMNS * ROWS).fill(null), turn: first, status: 'playing', line: [],
})

/** Where a cat dropped in a column comes to rest, or null when the column is full. */
export function landing(cells: readonly Cell[], column: number): number | null {
  if (!Number.isInteger(column) || column < 0 || column >= COLUMNS) return null
  for (let row = ROWS - 1; row >= 0; row--) if (cells[row * COLUMNS + column] === null) return row * COLUMNS + column
  return null
}

/** The match after the next cat, or null when it cannot go there. */
export function drop(match: Match, column: number): Match | null {
  const at = match.status === 'playing' ? landing(match.cells, column) : null
  if (at === null) return null
  const side = match.turn
  const cells = match.cells.map((c, i) => (i === at ? side : c))
  const made = FOURS.filter((four) => four.includes(at) && four.every((i) => cells[i] === side))
  const line = [...new Set(made.flat())].sort((a, b) => a - b)
  const status = line.length > 0 ? (side === 'me' ? 'won' : 'lost') : cells.includes(null) ? 'playing' : 'draw'
  return { ...match, columns: [...match.columns, column], cells, turn: other(side), status, line }
}

/** Plays a record again from the start. Null when it could not have happened. */
export const replay = ({ level, seed, first, columns }: MatchRecord): Match | null =>
  columns.reduce<Match | null>((match, column) => match && drop(match, column), newMatch(level, seed, first))

export const recordOf = ({ level, seed, first, columns }: Match): MatchRecord => ({ level, seed, first, columns })

/** The square of the last cat, or null on an empty board. */
export function lastSquare({ cells, columns }: Match): number | null {
  const column = columns.at(-1)
  if (column === undefined) return null
  const below = landing(cells, column)
  return below === null ? column : below + COLUMNS
}

/** Cats that make four with the very next drop: three in a row beside a place that can be reached now. */
export function nearlyFour(cells: readonly Cell[], side: Side): { cats: readonly number[]; columns: readonly number[] } {
  const cats = new Set<number>()
  const columns = new Set<number>()
  for (let column = 0; column < COLUMNS; column++) {
    const at = landing(cells, column)
    if (at === null) continue
    for (const four of FOURS) {
      if (!four.includes(at) || !four.every((i) => i === at || cells[i] === side)) continue
      columns.add(column)
      four.forEach((i) => i !== at && cats.add(i))
    }
  }
  return { cats: [...cats], columns: [...columns] }
}
