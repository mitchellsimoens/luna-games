import { useCallback, useEffect, useRef, useState } from 'react'
import type { Throw } from '../engine/ai'
import type { Hit } from '../engine/board'
import { begin, opponentThrow, other, takeThrow, targetsOf, withFleet, type Match, type Side } from '../engine/match'
import type { Placement } from '../engine/shapes'

/** A throw in the air. The match changes only when it lands. */
export interface Flight {
  id: number
  by: Side
  cells: readonly number[]
  shot: Throw
}

export interface Landed {
  id: number
  by: Side
  hits: readonly Hit[]
}

/** Milliseconds. */
export interface Pace {
  fly: number
  think: number
  /** Extra time to enjoy a friend being found. */
  cheer: number
  /** Before the end dialog. */
  end: number
}

export const PACE: Pace = { fly: 620, think: 1000, cheer: 1100, end: 2200 }
/** Nothing flies, but there is still time to read what happened. */
export const CALM_PACE: Pace = { fly: 80, think: 1300, cheer: 900, end: 1200 }

interface State {
  match: Match
  flight: Flight | null
  landed: Landed | null
}

interface Options {
  pace: Pace
  onChange(match: Match): void
  /** Once, when the last friend is found. */
  onFinish(match: Match): void
}

/** The turns of a match in time: throw, fly, land, and the opponent's answer. */
export function useMatch(initial: Match, { pace, onChange, onFinish }: Options) {
  const [state, setState] = useState<State>({ match: initial, flight: null, landed: null })
  const { match, flight, landed } = state
  const tell = useRef({ onChange, onFinish })
  useEffect(() => {
    tell.current = { onChange, onFinish }
  })

  const launch = useCallback(
    (from: Match, shot: Throw): boolean => {
      const cells = targetsOf(from.boards[other(from.turn)], shot)
      if (cells.length === 0 || (shot.big && from.gifts[from.turn] < 1)) return false
      setState((s) => ({ ...s, flight: { id: from.throws.me + from.throws.them + 1, by: from.turn, cells, shot } }))
      return true
    },
    [],
  )

  // The throw in the air lands.
  useEffect(() => {
    if (!flight) return
    const timer = setTimeout(() => {
      const result = takeThrow(match, flight.shot)
      if (!result) {
        setState((s) => ({ ...s, flight: null }))
        return
      }
      setState({ match: result.match, flight: null, landed: { id: flight.id, by: flight.by, hits: result.hits } })
      if (result.match.status === 'playing') tell.current.onChange(result.match)
      else tell.current.onFinish(result.match)
    }, pace.fly)
    return () => clearTimeout(timer)
  }, [flight, match, pace])

  // The opponent thinks, then throws.
  const theirTurn = match.status === 'playing' && match.turn === 'them' && !flight
  const cheering = landed?.hits.some((h) => h.kind === 'found') ?? false
  useEffect(() => {
    if (!theirTurn) return
    const timer = setTimeout(() => launch(match, opponentThrow(match)), pace.think + (cheering ? pace.cheer : 0))
    return () => clearTimeout(timer)
  }, [theirTurn, cheering, match, pace, launch])

  const change = (next: Match) => {
    if (next === match) return
    setState((s) => ({ ...s, match: next }))
    onChange(next)
  }

  const myTurn = match.status === 'playing' && match.turn === 'me' && !flight
  return {
    match,
    flight,
    landed,
    myTurn,
    /** False when that throw is not allowed now. */
    throwAt: (shot: Throw): boolean => myTurn && launch(match, shot),
    arrange: (pieces: readonly Placement[]) => change(withFleet(match, pieces)),
    start: () => change(begin(match)),
  }
}
