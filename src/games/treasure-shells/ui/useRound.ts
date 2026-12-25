import { useEffect, useRef, useState } from 'react'
import { beforeSwap, openShell, type Round } from '../engine/round'

/** `show`: two shells are open to look at. `crab`: it is moving shells. `peek`: everything is open. */
export type Phase = 'idle' | 'peek' | 'show' | 'crab'

const PAIR_MS = 700
const MISS_MS = 1400
/** A little longer than the crab needs in the scene. */
export const CRAB_MS = 2100
export const PEEK_MS = 2600

interface Now {
  round: Round
  phase: Phase
}

/** The crab and a peek have to be seen. Anything else may be cut short by a quick player. */
const isBusy = ({ round, phase }: Now) => phase === 'crab' || phase === 'peek' || (phase === 'show' && round.swap !== null)

/**
 * A round in time. The rules answer at once; the eyes need a moment.
 * While `paused` nobody can see the shells, so the phase waits, and starts again from its beginning.
 */
export function useRound(initial: Round, paused: boolean, onChange: (round: Round) => void) {
  // A round that was left during the crab's visit shows the visit again.
  const [now, setNow] = useState<Now>(() => ({ round: initial, phase: initial.swap ? 'crab' : 'idle' }))
  /** Always the newest, also for two taps before the next picture. */
  const newest = useRef(now)
  const tell = useRef(onChange)
  useEffect(() => {
    tell.current = onChange
  })
  const become = (next: Now) => {
    newest.current = next
    setNow(next)
  }

  useEffect(() => {
    const { round, phase } = now
    if (phase === 'idle' || paused) return
    const ms = { peek: PEEK_MS, crab: CRAB_MS, show: round.last?.pair ? PAIR_MS : MISS_MS }[phase]
    const timer = setTimeout(() => become({ round, phase: phase === 'show' && round.swap ? 'crab' : 'idle' }), ms)
    return () => clearTimeout(timer)
  }, [now, paused])

  const { round, phase } = now
  const { found, open, last } = round
  const crabWaits = phase === 'crab' && paused
  return {
    round, phase, busy: isBusy(now),
    crabWorks: phase === 'crab' && !paused,
    /** Where every shell is to be seen now. */
    places: phase === 'show' || crabWaits ? beforeSwap(round) : round.at,
    /** Which shells are open to see now. */
    shown: found.map((f, i) => f || i === open || (phase === 'peek' && !paused) || (phase === 'show' && last !== null && last.shells.includes(i))),
    openAt: (square: number) => {
      const next = isBusy(newest.current) ? null : openShell(newest.current.round, square)
      if (!next) return
      become({ round: next, phase: next.last ? 'show' : 'idle' })
      tell.current(next)
    },
    peek: () => {
      const { round: old } = newest.current
      if (isBusy(newest.current) || old.peeked || old.done) return
      const next = { ...old, peeked: true }
      become({ round: next, phase: 'peek' })
      tell.current(next)
    },
  }
}
