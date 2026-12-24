import { PUZZLES, type LevelId } from '../content/puzzles'
import { drive, isOut, readLot, type Lot, type Move } from './lot'

/** All there is to know about a round; where the cars stand follows from it. */
export interface RoundRecord {
  level: LevelId
  /** Its place in the level's list, from 0. */
  puzzle: number
  moves: readonly Move[]
  hinted: boolean
}

export interface Round extends RoundRecord {
  lot: Lot
  out: boolean
}

/** Null when there is no such puzzle. */
export function newRound(level: LevelId, puzzle: number): Round | null {
  const lot = readLot(PUZZLES[level][puzzle]?.lot ?? '')
  return lot && { level, puzzle, moves: [], hinted: false, lot, out: isOut(lot) }
}

/** The round after a move, or null when something is in the way. The same car twice in a row is one move. */
export function go(round: Round, move: Move): Round | null {
  const lot = round.out ? null : drive(round.lot, move)
  if (!lot) return null
  const last = round.moves.at(-1)
  const before = round.moves.slice(0, -1)
  const by = last?.car === move.car ? last.by + move.by : null
  const moves = by === null ? [...round.moves, move] : by === 0 ? before : [...before, { car: move.car, by }]
  return { ...round, moves, lot, out: isOut(lot) }
}

/** One move back; the same round when there is none. */
export function undo(round: Round): Round {
  const last = round.moves.at(-1)
  const lot = last && !round.out ? drive(round.lot, { car: last.car, by: -last.by }) : null
  return lot ? { ...round, moves: round.moves.slice(0, -1), lot } : round
}

/** Plays a record again from the start. Null when it could not have happened. */
export function replay({ level, puzzle, moves, hinted }: RoundRecord): Round | null {
  const start = newRound(level, puzzle)
  const end = moves.reduce<Round | null>((round, move) => round && go(round, move), start)
  return end && { ...end, hinted }
}

export const recordOf = ({ level, puzzle, moves, hinted }: Round): RoundRecord => ({ level, puzzle, moves, hinted })

export const fewestOf = ({ level, puzzle }: RoundRecord): number => PUZZLES[level][puzzle].fewest

/** The stars this round is still good for: 3, 2 or 1. */
export function starsOf(round: RoundRecord): number {
  const fewest = fewestOf(round)
  const used = round.moves.length
  if (used > fewest * 2) return 1
  return used > fewest + Math.ceil(fewest / 4) || round.hinted ? 2 : 3
}
