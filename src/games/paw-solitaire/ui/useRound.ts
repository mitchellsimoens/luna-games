import { useEffect, useMemo, useRef, useState } from 'react'
import { LEVELS } from '../engine/levels'
import { isDone, play, undo, type Round } from '../engine/round'
import { finishing, isStuck, solve } from '../engine/solve'
import { COLUMNS, STOCK, targets, TURN, type Move } from '../engine/table'
import type { Spot } from '../scene/layout'

/** Something to say that is not a move. */
export type Note = 'nowhere' | 'under' | 'empty' | 'undone' | 'lost'

/** So many tables a hint looks at: well under a blink on a tablet. */
const LOOK = 5000
/** And when that finds nothing, once more, also at odd moves. */
const LOOK_AGAIN = 12_000
/** Between two cards that go home by themselves. */
export const FINISH_MS = 130

interface Now {
  round: Round
  note: Note | null
  hint: Move | null
  /** A card that has nowhere to go. A new object each time. */
  refused: Spot | null
  /** What is still to do by itself at the end. */
  rest: readonly Move[]
}

const same = (a: readonly Move[], b: readonly Move[]) => a.length <= b.length && a.every((move, i) => move.every((n, k) => n === b[i][k]))

/** A round in play: taps, drags, undo, hints, and the cards that run home at the end. */
export function useRound(initial: Round, paused: boolean, onChange: (round: Round) => void) {
  const [now, setNow] = useState<Now>({ round: initial, note: null, hint: null, refused: null, rest: [] })
  /** Always the newest, also for two taps before the next picture. */
  const newest = useRef(now)
  const tell = useRef(onChange)
  /** All moves of the way to win that the last hint found, from the first deal on. */
  const way = useRef<readonly Move[]>([])
  /** The round as it was at the last hint: asking twice costs once. */
  const paid = useRef<readonly Move[] | null>(null)
  useEffect(() => {
    tell.current = onChange
  })
  const become = (next: Partial<Now>) => {
    // A hint stays until something moves.
    newest.current = { ...newest.current, note: null, refused: null, ...(next.round && { hint: null }), ...next }
    setNow(newest.current)
  }
  const go = (move: Move, rest: readonly Move[] = []): boolean => {
    const next = play(newest.current.round, move)
    if (!next) return false
    become({ round: next, rest })
    tell.current(next)
    return true
  }

  const { round, rest } = now
  const act = useRef(go)
  useEffect(() => {
    act.current = go
  })
  useEffect(() => {
    if (rest.length === 0 || paused) return
    const timer = setTimeout(() => act.current(rest[0], rest.slice(1)), FINISH_MS)
    return () => clearTimeout(timer)
  }, [rest, paused])

  const level = LEVELS[round.level]
  const ready = useMemo(() => finishing(round.table, level), [round.table, level])
  const stuck = useMemo(() => isStuck(round.table, level), [round.table, level])
  const running = () => newest.current.rest.length > 0 || isDone(newest.current.round)

  return {
    ...now, stuck, canFinish: ready !== null && rest.length === 0,
    /** Every card finds its own way: home if it can, or else the next column that takes it. */
    tap: (spot: Spot) => {
      if (running()) return
      const { table } = newest.current.round
      if (spot.pile === STOCK) {
        if (!go(TURN)) become({ note: 'empty' })
        return
      }
      if (spot.count === 0) return
      const [to] = targets(table, spot.pile, spot.count)
      if (to !== undefined) go([spot.pile, to, spot.count])
      else become({ note: spot.pile < COLUMNS && spot.count > 1 ? 'under' : 'nowhere', refused: { ...spot } })
    },
    drop: (move: Move) => void (running() || go(move)),
    undo: () => {
      const back = isDone(newest.current.round) ? null : undo(newest.current.round)
      if (!back) return
      become({ round: back, note: 'undone', rest: [] })
      tell.current(back)
    },
    askHint: () => {
      const { round: old, hint: shown } = newest.current
      if (running() || shown) return
      if (!same(old.moves, way.current) || way.current.length === old.moves.length) way.current = [...old.moves, ...(solve(old.table, level, LOOK) ?? solve(old.table, level, LOOK_AGAIN, true) ?? [])]
      const found = way.current.at(old.moves.length)
      // Saying that there is no way costs nothing.
      if (!found) return become({ note: 'lost' })
      const again = paid.current?.length === old.moves.length && same(paid.current, old.moves)
      paid.current = old.moves
      const next = again ? old : { ...old, hints: old.hints + 1 }
      become({ round: next, hint: found })
      tell.current(next)
    },
    finish: () => {
      const { round: old } = newest.current
      if (!running()) become({ rest: finishing(old.table, level) ?? [] })
    },
  }
}
