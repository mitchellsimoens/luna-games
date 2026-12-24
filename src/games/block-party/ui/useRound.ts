import { useState } from 'react'
import { place, type Game, type Move, type Spot } from '../engine/game'

export interface LastMove extends Move {
  /** Changes with every move. */
  id: number
  scoreBefore: number
}

interface Options {
  onMove(game: Game): void
}

/** The round being played. The rules answer at once; pictures may take their time. */
export function useRound(initial: Game, { onMove }: Options) {
  const [{ game, last }, setState] = useState<{ game: Game; last: LastMove | null }>({ game: initial, last: null })
  /** False when the block does not go there. */
  const put = (slot: number, at: Spot): boolean => {
    const move = place(game, slot, at)
    if (!move) return false
    setState({ game: move.game, last: { ...move, id: move.game.moves, scoreBefore: game.score } })
    onMove(move.game)
    return true
  }
  return { game, last, put }
}
