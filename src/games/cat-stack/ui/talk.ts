import type { Moment, Opponent } from '../content/opponents'
import { COLUMNS, nearlyFour, other, replay, type Match } from '../engine/match'

/** "D": columns are lettered, as on the board for screen readers. */
export const columnName = (column: number): string => String.fromCharCode(65 + column)

function momentOf(match: Match): Moment {
  if (match.status === 'won') return 'youWin'
  if (match.status === 'lost') return 'iWin'
  if (match.status === 'draw') return 'draw'
  const before = replay({ ...match, columns: match.columns.slice(0, -1) })
  if (match.columns.length === 0 || !before) return 'hello'
  const by = before.turn
  const stopped = nearlyFour(before.cells, other(by)).columns.includes(match.columns[match.columns.length - 1])
  const three = nearlyFour(match.cells, by).columns.length > 0
  if (by === 'me') return stopped ? 'blocked' : three ? 'uhOh' : 'think'
  return stopped ? 'block' : three ? 'close' : 'drop'
}

/** What the opponent says. It changes from turn to turn. */
export function lineFor(opponent: Opponent, match: Match): string {
  const lines = opponent.lines[momentOf(match)]
  return lines[(match.seed + match.columns.length) % lines.length]
}

interface NewsOptions {
  match: Match
  name: string
  refused: boolean
  /** Warn about three in a row. */
  help: boolean
}

export function news({ match, name, refused, help }: NewsOptions): string {
  if (match.status === 'won') return 'Four in a row! You win!'
  if (match.status === 'lost') return `Four in a row for ${name}.`
  if (match.status === 'draw') return 'The board is full. It’s a draw!'
  if (match.turn === 'them') return `${name} is thinking…`
  if (refused) return 'That column is full.'
  if (help && nearlyFour(match.cells, 'me').columns.length > 0) return 'You can make four!'
  if (help && nearlyFour(match.cells, 'them').columns.length > 0) return `Careful, ${name} has three!`
  return match.columns.length === 0 ? 'You begin. Pick a column!' : 'Your turn!'
}

export const columnOf = (square: number): number => square % COLUMNS
