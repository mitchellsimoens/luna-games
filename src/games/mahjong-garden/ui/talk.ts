import { TILE_SETS, type SetId } from '../content/tiles'
import { COST, isDone, isShuffle, type Move, type Round } from '../engine/round'
import type { Note } from './useRound'

export const nameOf = (round: Round, set: SetId, tile: number): string => TILE_SETS[set].pictures[round.kinds[tile]].name
export const tilesLeft = ({ there }: Round): number => there.filter(Boolean).length
/** What the next pair with the butterfly brings on top. */
export const wishPoints = ({ chain }: Round): number => Math.min(COST.most, (chain + 1) * COST.wish)

interface Now {
  round: Round
  set: SetId
  chosen: number | null
  hint: Move | null
  note: Note | null
  stuck: boolean
}

/** The line under the tiles. It says what just happened, or what would help. */
export function news({ round, set, chosen, hint, note, stuck }: Now): string {
  const name = (tile: number) => nameOf(round, set, tile)
  if (isDone(round)) return 'The whole garden is in bloom!'
  if (note === 'nothing') return 'Shuffling cannot help here. Undo a few moves.'
  if (stuck) return 'No pairs left. Shuffle the tiles, or undo.'
  if (note === 'blocked') return 'That tile is stuck. Its left or right side must be free, and its top.'
  if (hint) return note === 'lost' ? `Here is a pair: ${name(hint[0])}. It may not be enough to clear them all.` : `Here is a good pair: ${name(hint[0])}!`
  if (note === 'different') return `Not the same. Now look for this one: ${name(chosen!)}.`
  if (chosen !== null) return `Now find the same again: ${name(chosen)}.`
  if (note === 'undone') return 'One step back.'
  const last = round.moves.at(-1)
  if (!last) return `${round.board.name}! Find two tiles that are the same.`
  if (isShuffle(last)) return 'All mixed up. There are pairs again!'
  if (round.chain > 1) return `${round.chain} wishes in a row!`
  if (round.chain === 1) return 'The butterfly is happy! Extra points.'
  return `A pair: ${name(last[0])}!`
}
