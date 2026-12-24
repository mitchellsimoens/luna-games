import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { canDraw3d, prefersReducedMotion } from '../../../platform/play/support'
import type { Profile } from '../../../platform/storage/profileRepo'
import { MomentBoundary } from '../../../platform/ui/MomentBoundary'
import { LEVEL_TEXTS } from '../content/levels'
import { carName, LOOKS } from '../content/looks'
import { reach, type Move } from '../engine/lot'
import { go, newRound, starsOf, undo, type Round } from '../engine/round'
import { solve } from '../engine/solve'
import { LotButtons } from './LotButtons'
import { news, wayOf, type Note } from './talk'

const Stage = lazy(() => import('../scene/Stage'))
/** Time to see the cat drive off, before the end dialog. */
const END_MS = 2400
const ARROWS = { left: '←', right: '→', up: '↑', down: '↓' } as const

interface PlayScreenProps {
  initial: Round
  profile: Profile
  onRound(round: Round): void
  /** The car is out and there was time to see it. */
  onEnded(): void
  onMenu(): void
  onHelp(): void
}

export function PlayScreen({ initial, profile, onRound, onEnded, onMenu, onHelp }: PlayScreenProps) {
  const [calm] = useState(prefersReducedMotion)
  const [draws3d, setDraws3d] = useState(canDraw3d)
  const [round, setRound] = useState(initial)
  const [picked, setPicked] = useState<number | null>(null)
  const [hint, setHint] = useState<Move | null>(null)
  const [note, setNote] = useState<Note>(null)
  const { lot, out, moves, level, puzzle } = round
  const look = LOOKS[profile.theme]

  const ended = useRef(onEnded)
  useEffect(() => {
    ended.current = onEnded
  })
  useEffect(() => {
    if (!out) return
    const timer = setTimeout(() => ended.current(), END_MS)
    return () => clearTimeout(timer)
  }, [out])

  const show = (next: Round, why: Note = null) => {
    setRound(next)
    setHint(null)
    setNote(why)
    onRound(next)
  }
  const driveCar = (move: Move) => {
    if (out) return
    const next = go(round, move)
    if (next) show(next)
    else setNote('bump')
    if (next?.out) setPicked(null)
  }
  const pick = (car: number | null) => {
    if (out) return
    setPicked(car)
    setNote(null)
  }
  const back = () => {
    const next = undo(round)
    if (!out && next !== round) show(next, 'undone')
  }
  const again = () => {
    const fresh = newRound(level, puzzle)
    if (!fresh || out || moves.length === 0) return
    setPicked(null)
    // A hint stays a hint: starting over does not bring the third star back.
    show({ ...fresh, hinted: round.hinted }, 'restarted')
  }
  const help = () => {
    const next = solve(lot)?.[0]
    if (!next) return
    setPicked(null)
    setHint(next)
    setNote(null)
    if (round.hinted) return
    const hinted = { ...round, hinted: true }
    setRound(hinted)
    onRound(hinted)
  }

  const stars = starsOf(round)
  const free = picked === null ? null : reach(lot, picked)
  const lotButtons = (hidden: boolean) => (
    <LotButtons lot={lot} look={look} picked={picked} hint={hint} hidden={hidden} onPick={pick} onDrive={driveCar} />
  )

  return (
    <main className="play-screen pm-play" data-out={out || undefined} data-moves={moves.length}>
      <header className="play-top">
        <button type="button" className="btn btn-round" aria-label="Back" onClick={onMenu}>
          <span aria-hidden="true">←</span>
        </button>
        <div className="pm-score">
          <strong>
            <span className="play-badge" data-level={level}>{LEVEL_TEXTS[level].label}</span> {puzzle + 1}
          </strong>
          <span className="pm-stars" role="img" aria-label={`${moves.length} ${moves.length === 1 ? 'move' : 'moves'}, good for ${stars} ${stars === 1 ? 'star' : 'stars'}`}>
            {[1, 2, 3].map((n) => <i key={n} data-lost={n > stars || undefined}>⭐</i>)}
            <b key={moves.length}>{moves.length}</b>
          </span>
        </div>
        <button type="button" className="btn btn-round" aria-label="How to play" onClick={onHelp}>
          <span aria-hidden="true">?</span>
        </button>
      </header>

      <div className="play-stage">
        {draws3d ? (
          <>
            <MomentBoundary fallback={null} onFail={() => setDraws3d(false)}>
              <Suspense fallback={<p className="play-loading">Getting ready…</p>}>
                <Stage
                  lot={lot} out={out} theme={profile.theme} picked={picked} hint={hint} calm={calm}
                  onPick={pick} onDrive={driveCar} onBump={() => setNote('bump')}
                />
              </Suspense>
            </MomentBoundary>
            {lotButtons(true)}
          </>
        ) : (
          <div className="pm-flat">{lotButtons(false)}</div>
        )}
      </div>

      <footer className="play-bottom">
        <div className="pm-news">
          <p className="play-news" role="status">
            {news(round, hint, picked, note)}
          </p>
        </div>
        {/* aria-disabled, not disabled: a button that switches off under the keyboard must keep its focus. */}
        <div className="pm-tools" data-gone={out || undefined}>
          <button type="button" className="btn" aria-label="Undo" aria-disabled={moves.length === 0 || out} onClick={back}>
            <span aria-hidden="true">↩️</span>
          </button>
          {picked !== null && free && ([-1, 1] as const).map((by) => {
            const way = wayOf(lot, { car: picked, by })
            return (
              <button
                key={by} type="button" className="btn btn-primary" aria-label={`Drive the ${carName(lot, picked)} ${way}`}
                aria-disabled={(by < 0 ? free.back : free.forward) === 0} onClick={() => driveCar({ car: picked, by })}
              >
                <span aria-hidden="true">{ARROWS[way as keyof typeof ARROWS]}</span>
              </button>
            )
          })}
          <button type="button" className="btn" aria-label="Hint" disabled={out} onClick={help}>
            <span aria-hidden="true">💡</span>
          </button>
          <button type="button" className="btn" aria-label="Start over" aria-disabled={moves.length === 0 || out} onClick={again}>
            <span aria-hidden="true">🔄</span>
          </button>
        </div>
      </footer>
    </main>
  )
}
