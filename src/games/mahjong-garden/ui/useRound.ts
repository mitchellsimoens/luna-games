import { useMemo, useRef, useState } from 'react'
import { isFree } from '../engine/board'
import { isDone, matches, pairsOf, payHint, play, SHUFFLE, undo, type Move, type Round } from '../engine/round'
import { solve } from '../engine/solve'

/** Something to say that is not a move. */
export type Note = 'blocked' | 'different' | 'undone' | 'lost' | 'nothing'

/** So many boards a hint looks at: well under a blink on a tablet. */
const LOOK = 1500
/** Hint comes back where Shuffle was: a second tap this soon was not meant for it. */
const DOUBLE_TAP_MS = 600
const NONE: readonly number[] = []

interface Now {
  round: Round
  chosen: number | null
  note: Note | null
  hint: Move | null
  /** Tiles that cannot be taken. A new list each time. */
  refused: readonly number[]
}

const same = (a: readonly Move[], b: readonly Move[]) => a.length <= b.length && a.every(([x, y], i) => x === b[i][0] && y === b[i][1])

/** A round in play: choosing tiles, undo, hints and shuffling. */
export function useRound(initial: Round, onChange: (round: Round) => void) {
  const [now, setNow] = useState<Now>({ round: initial, chosen: null, note: null, hint: null, refused: NONE })
  /** Always the newest, also for two taps before the next picture. */
  const newest = useRef(now)
  /** All moves of the way to the end that the last hint found, from the start on. */
  const way = useRef<readonly Move[]>([])
  const shuffledAt = useRef(-Infinity)

  const become = (next: Partial<Now>) => {
    // A hint stays until something is taken.
    newest.current = { ...newest.current, note: null, refused: NONE, ...(next.round && { hint: null, chosen: null }), ...next }
    setNow(newest.current)
    if (next.round) onChange(next.round)
  }
  const { round } = now
  const stuck = useMemo(() => !isDone(round) && pairsOf(round).length === 0, [round])

  return {
    ...now, stuck,
    tap: (tile: number) => {
      const { round: old, chosen } = newest.current
      if (!old.there[tile]) return
      if (!isFree(old.board, old.there, tile)) return become({ note: 'blocked', refused: [tile] })
      if (chosen === null) return become({ chosen: tile })
      if (chosen === tile) return become({ chosen: null })
      const next = matches(old, chosen, tile) ? play(old, [chosen, tile]) : null
      if (next) become({ round: next })
      // The new tile stays chosen: most of the time that is what was meant.
      else become({ chosen: tile, note: 'different', refused: [chosen] })
    },
    undo: () => {
      const back = undo(newest.current.round)
      if (back) become({ round: back, note: 'undone' })
    },
    askHint: () => {
      const { round: old, hint: shown } = newest.current
      if (isDone(old) || shown || Date.now() - shuffledAt.current < DOUBLE_TAP_MS) return
      const { moves } = old
      if (!same(moves, way.current) || way.current.length === moves.length) way.current = [...moves, ...(solve(old, LOOK) ?? [])]
      const sure = way.current.at(moves.length)
      const hint = sure ?? pairsOf(old).at(0)
      if (!hint) return
      become({ round: payHint(old), hint, note: sure ? null : 'lost' })
    },
    shuffle: () => {
      const next = play(newest.current.round, SHUFFLE)
      if (next) shuffledAt.current = Date.now()
      become(next ? { round: next } : { note: 'nothing' })
    },
  }
}
