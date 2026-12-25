import type { LevelId } from './levels'
import { newRound, play, type Move, type Round } from './round'
import { solve } from './solve'

/** A way to clear this board from where it is. Only for tests. */
export function wayToClear(round: Round): readonly Move[] {
  const way = solve(round, 20_000)
  if (!way) throw new Error('No way to clear the board was found')
  return way
}
export const playAll = (round: Round, moves: readonly Move[]): Round => moves.reduce((r, move) => play(r, move)!, round)

/** A round that needs only `left` more pairs. */
export function almost(level: LevelId, seed: number, left: number): Round {
  const round = newRound(level, seed)
  const way = wayToClear(round)
  return playAll(round, way.slice(0, way.length - left))
}
