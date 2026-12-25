/** Ways through a round, for tests: they know what is in every shell. */
import { openShell, type Round } from './round'

const closed = (round: Round) => round.at.map((_, shell) => shell).filter((shell) => !round.found[shell])
const squares = (round: Round, same: boolean): [number, number] => {
  const free = closed(round)
  for (const a of free) for (const b of free) if (a !== b && (round.treasure[a] === round.treasure[b]) === same) return [round.at[a], round.at[b]]
  throw new Error('nothing left')
}
/** Two squares with the same treasure. */
export const pairIn = (round: Round) => squares(round, true)
/** Two squares with different treasure. */
export const missIn = (round: Round) => squares(round, false)
export const turn = (round: Round, both: readonly number[]): Round => both.reduce((r, square) => openShell(r, square)!, round)

export function finish(round: Round, leave = 0): Round {
  let now = round
  while (closed(now).length > leave) now = turn(now, pairIn(now))
  return now
}
/** Misses until the next one brings the crab. */
export function annoy(round: Round, patience: number): Round {
  let now = round
  while (now.misses < patience - 1) now = turn(now, missIn(now))
  return now
}
