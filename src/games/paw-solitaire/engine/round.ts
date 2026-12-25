import { LEVELS, type LevelId } from './levels'
import { cardsHome, deal, isWon, step, type Move, type Table } from './table'

/** A round as it is saved: the deal, and what was done with it. */
export interface RoundRecord {
  level: LevelId
  /** The number the pack was shuffled with. */
  deal: number
  moves: readonly Move[]
  undone: number
  hints: number
}

export interface Round extends RoundRecord {
  table: Table
}

const POINTS = { home: 10, quick: 2, hint: 20 }
/** Every move under this many brings extra points at the end. */
const QUICK = 300
export const HINT_COST = POINTS.hint

export const newRound = (level: LevelId, number: number): Round => ({
  level, deal: number, moves: [], undone: 0, hints: 0, table: deal(number, LEVELS[level]),
})

export function play(round: Round, move: Move): Round | null {
  const table = isWon(round.table) ? null : step(round.table, move, LEVELS[round.level])
  return table && { ...round, table, moves: [...round.moves, move] }
}

export function replay({ level, deal: number, moves, undone, hints }: RoundRecord): Round | null {
  let round: Round | null = { ...newRound(level, number), undone, hints }
  for (const move of moves) round = round && play(round, move)
  return round
}

/** One move back. It still counts as a move, so undoing is free but not faster. */
export function undo(round: Round): Round | null {
  if (round.moves.length === 0 || isWon(round.table)) return null
  return replay({ ...recordOf(round), moves: round.moves.slice(0, -1), undone: round.undone + 1 })
}

export const recordOf = ({ level, deal: number, moves, undone, hints }: Round): RoundRecord => ({ level, deal: number, moves, undone, hints })
export const isDone = (round: Round): boolean => isWon(round.table)
export const movesOf = (round: RoundRecord): number => round.moves.length + round.undone

/** Winning is the hard part, so only hints cost stars. */
export const starsOf = ({ hints }: RoundRecord): number => (hints === 0 ? 3 : hints <= 3 ? 2 : 1)

export function pointsOf(round: Round): number {
  const quick = isDone(round) ? Math.max(0, QUICK - movesOf(round)) * POINTS.quick : 0
  return Math.max(0, cardsHome(round.table) * POINTS.home + quick - round.hints * POINTS.hint)
}
