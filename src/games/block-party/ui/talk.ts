import type { Ranked } from '../../../platform/play/ranking'
import type { LastMove } from './useRound'

const lineCount = ({ cleared }: LastMove) => cleared.rows.length + cleared.columns.length

/** A word for the middle of the board, or null for an ordinary move. */
export function cheer(last: LastMove | null): string | null {
  if (!last) return null
  const lines = lineCount(last)
  if (lines === 0) return null
  if (last.game.cells.every((c) => c === 0)) return 'All clean!'
  if (lines >= 4) return 'WOW!'
  if (lines === 3) return 'Triple!'
  if (lines === 2) return 'Double!'
  return last.game.streak >= 2 ? `${last.game.streak} in a row!` : 'Nice!'
}

export interface Milestone {
  text: string
  emoji: string
}

/** What the last move got past: another player's best score, or your own. */
export function milestone(last: LastMove | null, record: number, rivals: readonly Ranked[]): Milestone | null {
  if (!last) return null
  const passed = (score: number) => last.scoreBefore <= score && last.game.score > score
  const beaten = rivals.find((r) => passed(r.score))
  if (beaten) return { text: `You passed ${beaten.profile.name}!`, emoji: '👑' }
  return record > 0 && passed(record) ? { text: 'Your best score ever!', emoji: '⭐' } : null
}

export function news(last: LastMove | null, over: boolean, picked: string | null, refused: boolean): string {
  if (over) return 'No more room!'
  if (refused) return 'It does not fit there.'
  if (picked) return `Where does the ${picked} go?`
  if (!last) return 'Drag a block onto the board.'
  const lines = lineCount(last)
  const points = `${last.points} ${last.points === 1 ? 'point' : 'points'}`
  return lines > 0 ? `${lines} ${lines === 1 ? 'line' : 'lines'} cleared! ${points}.` : `${points}. Fill a row or a column!`
}
