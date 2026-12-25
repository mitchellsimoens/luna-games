import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { canDraw3d, prefersReducedMotion } from '../../../platform/play/support'
import type { Profile } from '../../../platform/storage/profileRepo'
import { MomentBoundary } from '../../../platform/ui/MomentBoundary'
import type { DeckId } from '../content/decks'
import { LEVEL_TEXTS } from '../content/levels'
import { isDone, movesOf, pointsOf, starsOf, type Round } from '../engine/round'
import type { Spot } from '../scene/layout'
import { Piles } from './Piles'
import { movesText, news, passText } from './talk'
import { useRound } from './useRound'

const Stage = lazy(() => import('../scene/Stage'))
/** Time to see the cards leap, before the end dialog. */
const END_MS = 5000
const CALM_END_MS = 1200

interface PlayScreenProps {
  initial: Round
  deck: DeckId
  profile: Profile
  /** A dialog covers the cards. */
  covered: boolean
  onChange(round: Round): void
  /** Every card is home and there was time to see it. */
  onEnded(): void
  onMenu(): void
  onHelp(): void
}

export function PlayScreen({ initial, deck, profile, covered, onChange, onEnded, onMenu, onHelp }: PlayScreenProps) {
  const [calm] = useState(prefersReducedMotion)
  const [draws3d, setDraws3d] = useState(canDraw3d)
  const { round, note, hint, refused, rest, stuck, canFinish, tap, drop, undo, askHint, finish } = useRound(initial, covered, onChange)
  const [focus, setFocus] = useState<Spot | null>(null)
  const done = isDone(round)
  const stars = starsOf(round)
  const points = pointsOf(round)
  const passes = passText(round)

  const ended = useRef(onEnded)
  useEffect(() => {
    ended.current = onEnded
  })
  useEffect(() => {
    if (!done) return
    const timer = setTimeout(() => ended.current(), calm || !draws3d ? CALM_END_MS : END_MS)
    return () => clearTimeout(timer)
  }, [done, calm, draws3d])

  const piles = (hidden: boolean) => <Piles round={round} deck={deck} hint={hint} hidden={hidden} onTap={tap} onFocus={setFocus} />
  const running = rest.length > 0

  return (
    <main className="play-screen ps-play" data-moves={round.moves.length} data-done={done || undefined}>
      <header className="play-top">
        <button type="button" className="btn btn-round" aria-label="Back" onClick={onMenu}>
          <span aria-hidden="true">←</span>
        </button>
        <div className="ps-score">
          <span className="play-badge" data-level={round.level}>{LEVEL_TEXTS[round.level].label}</span>
          <strong role="img" aria-label={`${points} points`}><b key={points}>{points}</b></strong>
          <span className="ps-stars" role="img" aria-label={`${movesText(movesOf(round))}, good for ${stars} ${stars === 1 ? 'star' : 'stars'}`}>
            {[1, 2, 3].map((n) => <i key={n} data-lost={n > stars || undefined}>⭐</i>)}
          </span>
          {passes && <span className="ps-pass" role="img" aria-label={`Through the pack: ${passes.replace('/', ' of ')}`}>🔁 {passes}</span>}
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
                <Stage round={round} deck={deck} theme={profile.theme} hint={hint} focus={focus} refused={refused} calm={calm} onTap={tap} onDrop={drop} />
              </Suspense>
            </MomentBoundary>
            {piles(true)}
          </>
        ) : piles(false)}
      </div>

      <footer className="play-bottom">
        <div className="ps-news">
          <p className="play-news" role="status">{news(round, note, hint, stuck)}</p>
        </div>
        {/* aria-disabled, not disabled: a button that switches off under the keyboard must keep its focus. */}
        <div className="ps-tools" data-gone={done || undefined}>
          <button type="button" className="btn" aria-disabled={round.moves.length === 0 || done} data-call={stuck || note === 'lost' || undefined} onClick={undo}>
            <span aria-hidden="true">↩ </span>Undo
          </button>
          {canFinish || running ? (
            <button type="button" className="btn btn-primary" aria-disabled={running} onClick={finish}>
              <span aria-hidden="true">🏠 </span>All home!
            </button>
          ) : (
            <button type="button" className="btn" aria-disabled={done} onClick={askHint}>
              <span aria-hidden="true">💡 </span>Hint
            </button>
          )}
        </div>
      </footer>
    </main>
  )
}
