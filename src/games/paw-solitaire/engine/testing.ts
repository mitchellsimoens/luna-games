import { LEVELS, type LevelId } from './levels'
import { newRound, play, type Round } from './round'
import { solve } from './solve'
import type { Move } from './table'

/** A way to win this round from where it is. Only for tests. */
export function wayToWin(round: Round): readonly Move[] {
  const way = solve(round.table, LEVELS[round.level], 20_000)
  if (!way) throw new Error('No way to win was found')
  return way
}

export const playAll = (round: Round, moves: readonly Move[]): Round => moves.reduce((r, move) => play(r, move)!, round)

/** A round that needs only `left` more moves. */
export function almost(level: LevelId, deal: number, left: number): Round {
  const round = newRound(level, deal)
  const way = wayToWin(round)
  return playAll(round, way.slice(0, way.length - left))
}
