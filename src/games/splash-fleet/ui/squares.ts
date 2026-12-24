import type { World } from '../content/worlds'
import { pieceAt, type Board } from '../engine/board'
import { cellsOf } from '../engine/shapes'

/** "B3": column letter, row number. */
export const squareName = (cell: number, size: number): string =>
  `${String.fromCharCode(65 + (cell % size))}${Math.floor(cell / size) + 1}`

export interface Square {
  /** For screen readers, after the square's name. */
  says: string
  look: 'unknown' | 'empty' | 'hit' | 'found' | 'friend'
  emoji?: string
}

const EMPTY: Square = { says: 'empty', look: 'empty' }

/** Their board, without giving anything away. `reveal` shows who was never found, after the end. */
export function theirSquares(board: Board, world: World, reveal: boolean): Square[] {
  return board.marks.map((mark, cell) => {
    const friend = () => world.friends[pieceAt(board, cell)?.id ?? 'two']
    if (mark === 'found') return { says: `${friend().name}, found`, look: 'found', emoji: friend().emoji }
    if (mark === 'hit') return { says: 'somebody is here', look: 'hit', emoji: '⭐' }
    if (mark !== 'unknown') return EMPTY
    if (reveal && pieceAt(board, cell)) return { says: `${friend().name} was here`, look: 'friend', emoji: friend().emoji }
    return { says: 'not tried', look: 'unknown' }
  })
}

/** Your whole board in a sentence, for who cannot see it. */
export function myBoardLabel(board: Board, world: World): string {
  const friends = board.pieces.map((p) => {
    const marks = (cellsOf(p, board.size) ?? []).map((c) => board.marks[c])
    const state = marks.includes('found') ? 'found' : marks.includes('hit') ? 'touched' : 'hidden'
    return `${world.friends[p.id].name} ${state}`
  })
  return `Your board: ${friends.join(', ')}`
}

export function mySquares(board: Board, world: World): Square[] {
  return board.marks.map((mark, cell) => {
    const piece = pieceAt(board, cell)
    if (!piece) return mark === 'splash' ? EMPTY : { says: 'empty', look: 'unknown' }
    const { name, emoji } = world.friends[piece.id]
    if (mark === 'found') return { says: `${name}, found`, look: 'found', emoji }
    if (mark === 'hit') return { says: `${name}, touched`, look: 'hit', emoji }
    return { says: name, look: 'friend', emoji }
  })
}
