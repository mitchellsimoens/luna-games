import { createRng, pick } from '../../../platform/play/rng'
import { COLUMNS, FOUR, FOURS, landing, ROWS, type Cell, type LevelId, type Match, type Side } from './match'

interface Mind {
  /** How many drops it looks ahead. */
  depth: number
  /** How often it just plays somewhere. */
  slip: number
}

export const MINDS: Readonly<Record<LevelId, Mind>> = {
  easy: { depth: 1, slip: 0.55 },
  medium: { depth: 2, slip: 0.18 },
  hard: { depth: 5, slip: 0.04 },
  expert: { depth: 7, slip: 0 },
}

const WIN = 100_000
/** The middle takes part in the most rows of four, so good moves are found there first. */
const ORDER: readonly number[] = Array.from({ length: COLUMNS }, (_, i) => i).sort((a, b) => Math.abs(a - 3) - Math.abs(b - 3) || a - b)

// The search looks at tens of thousands of boards, so it works on plain numbers: 0 is empty, 1 is
// one side and 5 the other. The sum over a four then tells how many of each are in it.
const MARK: Readonly<Record<Side, number>> = { me: 1, them: 5 }
const FLAT = Int8Array.from(FOURS.flat())
/** For every square, where the fours it is part of start in FLAT. */
const STARTS_AT = Array.from({ length: COLUMNS * ROWS }, (_, at) => FOURS.flatMap((four, i) => (four.includes(at) ? [i * FOUR] : [])))
/** What a four is worth to `me`, by its sum. With cats of both sides in it, nothing. */
const WORTH = new Int8Array(FOUR * MARK.them + 1)
;[1, 6, 30].forEach((worth, i) => {
  WORTH[(i + 1) * MARK.me] = worth
  WORTH[(i + 1) * MARK.them] = -worth
})

interface Scratch {
  marks: Int8Array
  /** For every column, the square the next cat lands on; negative when full. */
  next: Int8Array
}

const scratchOf = (cells: readonly Cell[]): Scratch => ({
  marks: Int8Array.from(cells, (c) => (c ? MARK[c] : 0)),
  next: Int8Array.from({ length: COLUMNS }, (_, column) => landing(cells, column) ?? -1),
})

const sumAt = (marks: Int8Array, start: number): number =>
  marks[FLAT[start]] + marks[FLAT[start + 1]] + marks[FLAT[start + 2]] + marks[FLAT[start + 3]]

function valueForMe(marks: Int8Array): number {
  let value = 0
  for (let start = 0; start < FLAT.length; start += FOUR) value += WORTH[sumAt(marks, start)]
  return value
}

/** Whether a cat on this empty square completes a four. */
const makesFour = ({ marks }: Scratch, at: number, mark: number): boolean => {
  const starts = STARTS_AT[at]
  for (let i = 0; i < starts.length; i++) if (sumAt(marks, starts[i]) === mark * (FOUR - 1)) return true
  return false
}

/** Alpha-beta search: the best that `mark` can still reach. Every cat put down is taken back. */
function search(board: Scratch, mark: number, depth: number, alpha: number, beta: number): number {
  // Nothing beats winning now, and looking for that first saves most of the work.
  for (const column of ORDER) if (board.next[column] >= 0 && makesFour(board, board.next[column], mark)) return WIN + depth
  let best = -Infinity
  for (const column of ORDER) {
    if (board.next[column] < 0) continue
    const value = valueOf(board, column, mark, depth, Math.max(alpha, best), beta)
    if (value > best) best = value
    if (best >= beta) break
  }
  return best === -Infinity ? 0 : best
}

/** What a cat in this column is worth to its side. Winning sooner is worth more. */
function valueOf(board: Scratch, column: number, mark: number, depth: number, alpha: number, beta: number): number {
  const { marks, next } = board
  const at = next[column]
  if (makesFour(board, at, mark)) return WIN + depth
  marks[at] = mark
  next[column] = at - COLUMNS
  let value: number
  if (depth <= 1) value = mark === MARK.me ? valueForMe(marks) : -valueForMe(marks)
  else value = -search(board, MARK.me + MARK.them - mark, depth - 1, -beta, -alpha)
  marks[at] = 0
  next[column] = at
  return value
}

/** Every column that is as good as any other, looking `depth` drops ahead. */
export function bestColumns(cells: readonly Cell[], side: Side, depth: number): number[] {
  const board = scratchOf(cells)
  let best = -Infinity
  let columns: number[] = []
  for (const column of ORDER) {
    if (board.next[column] < 0) continue
    // One less than the best so far: worse columns are cut short, equal ones are still seen.
    const value = valueOf(board, column, MARK[side], depth, best - 1, Infinity)
    if (value > best) columns = []
    if (value >= best) columns.push(column)
    best = Math.max(best, value)
  }
  return columns
}

/** The opponent's column. The same match always gets the same answer. */
export function chooseColumn(match: Match, mind: Mind = MINDS[match.level]): number {
  const rng = createRng(match.seed + match.columns.length * 7919)
  const open = ORDER.filter((column) => landing(match.cells, column) !== null)
  if (rng() < mind.slip) return pick(rng, open)
  return pick(rng, bestColumns(match.cells, match.turn, mind.depth))
}
