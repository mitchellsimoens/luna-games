import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { canDraw3d, prefersReducedMotion } from '../../../platform/play/support'
import type { Profile } from '../../../platform/storage/profileRepo'
import { MomentBoundary } from '../../../platform/ui/MomentBoundary'
import { LEVEL_TEXTS } from '../content/levels'
import { TILE_SETS, type SetId } from '../content/tiles'
import { isDone, pointsOf, starsOf, type Round } from '../engine/round'
import { nameOf, news, tilesLeft, wishPoints } from './talk'
import { TileBoard } from './TileBoard'
import { useRound } from './useRound'

const Stage = lazy(() => import('../scene/Stage'))
/** Time to see the garden dance, before the end dialog. */
const END_MS = 4200
const CALM_END_MS = 1200

interface PlayScreenProps {
  initial: Round
  set: SetId
  profile: Profile
  onChange(round: Round): void
  /** The garden is clear and there was time to see it. */
  onEnded(): void
  onMenu(): void
  onHelp(): void
}

export function PlayScreen({ initial, set, profile, onChange, onEnded, onMenu, onHelp }: PlayScreenProps) {
  const [calm] = useState(prefersReducedMotion)
  const [draws3d, setDraws3d] = useState(canDraw3d)
  const { round, chosen, hint, note, refused, stuck, tap, undo, askHint, shuffle } = useRound(initial, onChange)
  const [aim, setAim] = useState<number | null>(null)
  const [focus, setFocus] = useState<number | null>(null)
  const done = isDone(round)
  const stars = starsOf(round)
  const points = pointsOf(round)
  const left = tilesLeft(round)

  const ended = useRef(onEnded)
  useEffect(() => {
    ended.current = onEnded
  })
  useEffect(() => {
    if (!done) return
    const timer = setTimeout(() => ended.current(), calm || !draws3d ? CALM_END_MS : END_MS)
    return () => clearTimeout(timer)
  }, [done, calm, draws3d])

  const raised = [...(chosen === null ? [] : [chosen]), ...(hint ?? [])]
  const tiles = (hidden: boolean) => <TileBoard round={round} set={set} raised={raised} hidden={hidden} onTap={tap} onFocus={setFocus} />

  return (
    <main className="play-screen mg-play" data-moves={round.moves.length} data-done={done || undefined}>
      <header className="play-top">
        <button type="button" className="btn btn-round" aria-label="Back" onClick={onMenu}>
          <span aria-hidden="true">←</span>
        </button>
        <div className="mg-score">
          <span className="play-badge" data-level={round.level}>{LEVEL_TEXTS[round.level].label}</span>
          <strong role="img" aria-label={`${points} points`}><b key={points}>{points}</b></strong>
          <span className="mg-stars" role="img" aria-label={`${left} tiles left, good for ${stars} ${stars === 1 ? 'star' : 'stars'}`}>
            {[1, 2, 3].map((n) => <i key={n} data-lost={n > stars || undefined}>⭐</i>)}
          </span>
          {round.wish !== null && (
            <span className="mg-wish" role="img" aria-label={`The butterfly sits on a tile with ${nameOf(round, set, round.wish)}: ${wishPoints(round)} more points`}>
              🦋 <b key={round.moves.length}>{TILE_SETS[set].pictures[round.kinds[round.wish]].emoji} +{wishPoints(round)}</b>
            </span>
          )}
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
                <Stage round={round} set={set} theme={profile.theme} chosen={chosen} hint={hint} focus={focus} aim={aim} refused={refused} calm={calm} onAim={setAim} onTap={tap} />
              </Suspense>
            </MomentBoundary>
            {tiles(true)}
          </>
        ) : tiles(false)}
      </div>

      <footer className="play-bottom">
        <div className="mg-news">
          <p className="play-news" role="status">{news({ round, set, chosen, hint, note, stuck })}</p>
        </div>
        {/* aria-disabled, not disabled: a button that switches off under the keyboard must keep its focus. */}
        <div className="mg-tools" data-gone={done || undefined}>
          <button type="button" className="btn" aria-disabled={round.moves.length === 0 || done} data-call={note === 'nothing' || undefined} onClick={undo}>
            <span aria-hidden="true">↩ </span>Undo
          </button>
          {stuck ? (
            <button type="button" className="btn btn-primary" data-call={note !== 'nothing' || undefined} onClick={shuffle}>
              <span aria-hidden="true">🔀 </span>Shuffle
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
