import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { SquareGrid, type GridSquare } from '../../../platform/play/SquareGrid'
import { canDraw3d, prefersReducedMotion } from '../../../platform/play/support'
import type { Profile } from '../../../platform/storage/profileRepo'
import { MomentBoundary } from '../../../platform/ui/MomentBoundary'
import { LEVEL_TEXTS } from '../content/levels'
import { LOOKS } from '../content/looks'
import { TREASURES } from '../content/treasures'
import { LEVELS } from '../engine/levels'
import { crabAbout, crabIn, pointsOf, starsOf, type Round } from '../engine/round'
import { inside, news, swapped, turnsText } from './talk'
import { useHiddenPage } from './useHiddenPage'
import { useRound } from './useRound'

const Stage = lazy(() => import('../scene/Stage'))
/** Time to see the treasure dance, before the end dialog. */
const END_MS = 2800

interface PlayScreenProps {
  initial: Round
  profile: Profile
  /** A dialog covers the shells. */
  covered: boolean
  onChange(round: Round): void
  /** Everything is found and there was time to see it. */
  onEnded(): void
  onMenu(): void
  onHelp(): void
}

export function PlayScreen({ initial, profile, covered, onChange, onEnded, onMenu, onHelp }: PlayScreenProps) {
  const [calm] = useState(prefersReducedMotion)
  const [draws3d, setDraws3d] = useState(canDraw3d)
  const [stageReady, setStageReady] = useState(false)
  const paused = useHiddenPage() || covered || (draws3d && !stageReady)
  const { round, phase, busy, crabWorks, places, shown, openAt, peek } = useRound(initial, paused, onChange)
  const [aim, setAim] = useState<number | null>(null)
  /** Where the keyboard is. */
  const [focus, setFocus] = useState<number | null>(null)
  const { level, treasure, found, turns, done, peeked } = round
  const look = LOOKS[profile.theme]

  const ended = useRef(onEnded)
  useEffect(() => {
    ended.current = onEnded
  })
  useEffect(() => {
    if (!done) return
    const timer = setTimeout(() => ended.current(), END_MS)
    return () => clearTimeout(timer)
  }, [done])

  const moved: readonly number[] = crabWorks && round.swap ? round.swap.from : []
  const squares = places.map((_, square): GridSquare => {
    const shell = places.indexOf(square)
    const { name, emoji } = TREASURES[treasure[shell]]
    return {
      says: shown[shell] ? `${name}${found[shell] ? ', found' : ''}` : 'closed shell',
      shows: shown[shell] ? emoji : '🐚',
      look: found[shell] ? 'found' : shown[shell] ? 'open' : 'closed',
      color: shown[shell] ? look.inside : look.shell[0],
      lit: moved.includes(square),
    }
  })
  const flat = (hidden: boolean) => (
    <SquareGrid label="Shells" columns={LEVELS[level].columns} squares={squares} hidden={hidden} onPick={openAt} onAim={setFocus} />
  )
  const stars = starsOf(round)
  const steps = crabIn(round)
  const about = crabAbout(round)
  const squaresText = swapped(round, phase)

  return (
    <main className="play-screen ts-play" data-phase={phase} data-turns={turns} data-done={done || undefined}>
      <header className="play-top">
        <button type="button" className="btn btn-round" aria-label="Back" onClick={onMenu}>
          <span aria-hidden="true">←</span>
        </button>
        <div className="ts-score">
          <span className="play-badge" data-level={level}>{LEVEL_TEXTS[level].label}</span>
          <strong className="ts-points" role="img" aria-label={`${pointsOf(round)} points`}>
            <b key={pointsOf(round)}>{pointsOf(round)}</b>
          </strong>
          <span className="ts-stars" role="img" aria-label={`${turnsText(turns)}, good for ${stars} ${stars === 1 ? 'star' : 'stars'}`}>
            {[1, 2, 3].map((n) => <i key={n} data-lost={n > stars || undefined}>⭐</i>)}
          </span>
          <span
            className="ts-crab" role="img" data-soon={(about && steps === 1) || undefined} data-asleep={!about || undefined}
            aria-label={about ? `The crab comes after ${steps} more ${steps === 1 ? 'miss' : 'misses'}` : 'The crab is asleep'}
          >
            🦀 <b key={steps}>{about ? steps : '💤'}</b>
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
                  round={round} places={places} open={shown} crabWorks={crabWorks} aim={busy ? null : aim} focus={focus}
                  theme={profile.theme} calm={calm} onAim={setAim} onOpen={openAt} onReady={() => setStageReady(true)}
                />
              </Suspense>
            </MomentBoundary>
            {flat(true)}
          </>
        ) : (
          <div className="ts-flat">{flat(false)}</div>
        )}
      </div>

      <footer className="play-bottom">
        <div className="ts-news">
          <p className="play-news" role="status">
            {news(round, phase)}
            {phase === 'peek' && <span className="visually-hidden"> {inside(round)}</span>}
            {squaresText && <span className={draws3d ? 'visually-hidden' : undefined}> {squaresText}</span>}
          </p>
        </div>
        {/* aria-disabled, not disabled: a button that switches off under the keyboard must keep its focus. */}
        <button type="button" className="btn ts-peek" aria-disabled={peeked || done || busy} data-gone={done || undefined} onClick={peek}>
          <span aria-hidden="true">👀 </span>Peek
        </button>
      </footer>
    </main>
  )
}
