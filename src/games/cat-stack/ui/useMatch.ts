import { useCallback, useEffect, useRef, useState } from 'react'
import { chooseColumn } from '../engine/ai'
import { drop, type Match } from '../engine/match'

/** The opponent's turn, in milliseconds: your cat lands, theirs moves over its column, and drops. */
const SHOW_MS = 750
const DROP_MS = 1400

/** The turns of a match in time. The rules answer at once; the opponent takes a moment. */
export function useMatch(initial: Match, onTurn: (match: Match) => void) {
  const [match, setMatch] = useState(initial)
  /** The column the opponent is about to pick. */
  const [theirs, setTheirs] = useState<number | null>(null)
  const tell = useRef(onTurn)
  useEffect(() => {
    tell.current = onTurn
  })

  const put = useCallback((from: Match, column: number): boolean => {
    const next = drop(from, column)
    if (!next) return false
    setMatch(next)
    setTheirs(null)
    tell.current(next)
    return true
  }, [])

  useEffect(() => {
    if (match.status !== 'playing' || match.turn !== 'them') return
    const column = { current: -1 }
    const show = setTimeout(() => {
      column.current = chooseColumn(match)
      setTheirs(column.current)
    }, SHOW_MS)
    const go = setTimeout(() => put(match, column.current), DROP_MS)
    return () => {
      clearTimeout(show)
      clearTimeout(go)
    }
  }, [match, put])

  const myTurn = match.status === 'playing' && match.turn === 'me'
  return { match, theirs, myTurn, /** False when that column is full. */ pick: (column: number): boolean => myTurn && put(match, column) }
}
