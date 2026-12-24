import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { Ranked } from '../../../platform/play/ranking'
import { SquareGrid, type GridSquare } from '../../../platform/play/SquareGrid'
import { canDraw3d, prefersReducedMotion } from '../../../platform/play/support'
import type { Profile } from '../../../platform/storage/profileRepo'
import { Avatar } from '../../../platform/ui/Avatar'
import { MomentBoundary } from '../../../platform/ui/MomentBoundary'
import { LOOKS, paintColor } from '../content/looks'
import { cellsIn, LEVELS, preview, spotCovering, type Game, type Spot } from '../engine/game'
import { FAMILY_NAMES, shapeOf } from '../engine/shapes'
import { HandButtons } from './HandButtons'
import { cheer, milestone, news } from './talk'
import { useRound } from './useRound'

const Stage = lazy(() => import('../scene/Stage'))
/** Time to see that nothing fits, before the end dialog. */
const END_MS = 2300

interface PlayScreenProps {
  initial: Game
  profile: Profile
  /** The best score when the round began. */
  record: number
  /** Other players' best scores at this level. */
  rivals: readonly Ranked[]
  onMove(game: Game): void
  /** The round is over and there was time to see it. */
  onEnded(): void
  onMenu(): void
  onHelp(): void
}

export function PlayScreen({ initial, profile, record, rivals, onMove, onEnded, onMenu, onHelp }: PlayScreenProps) {
  const [calm] = useState(prefersReducedMotion)
  const [draws3d, setDraws3d] = useState(canDraw3d)
  const { game, last, put } = useRound(initial, { onMove })
  const [picked, setPicked] = useState<number | null>(null)
  /** The waiting block the keyboard is on. */
  const [focused, setFocused] = useState<number | null>(null)
  const [aim, setAim] = useState<number | null>(null)
  const [refused, setRefused] = useState(false)
  const look = LOOKS[profile.theme]
  const { size } = LEVELS[game.level]
  const over = game.status === 'over'
  const stage = useRef<HTMLDivElement>(null)
  const byKeyboard = useRef(false)

  const ended = useRef(onEnded)
  useEffect(() => {
    ended.current = onEnded
  })
  useEffect(() => {
    if (!over) return
    const timer = setTimeout(() => ended.current(), END_MS)
    return () => clearTimeout(timer)
  }, [over])

  const pickedShape = picked !== null && game.hand[picked] ? shapeOf(game.hand[picked]) : null
  const aimed = useMemo(() => {
    const at = pickedShape && aim !== null ? spotCovering(game.cells, size, pickedShape, aim) : null
    return at && pickedShape ? preview(game.cells, size, pickedShape, at) : null
  }, [pickedShape, aim, game.cells, size])

  const pick = (slot: number, keyboard: boolean) => {
    if (over) return
    const again = picked === slot
    setPicked(again ? null : slot)
    setRefused(false)
    byKeyboard.current = keyboard
    if (keyboard && !again) stage.current?.querySelector<HTMLElement>('[data-square][tabindex="0"]')?.focus()
  }

  const drop = (slot: number, at: Spot): boolean => {
    const placed = put(slot, at)
    setRefused(!placed)
    if (placed) setPicked(null)
    return placed
  }

  const pickSquare = (square: number) => {
    if (picked === null || !pickedShape) return
    const at = spotCovering(game.cells, size, pickedShape, square)
    if (!at) setRefused(true)
    else if (drop(picked, at)) setAim(null)
  }

  // After placing with the keyboard, carry on from the next waiting block.
  const moves = game.moves
  useEffect(() => {
    if (moves === 0 || !byKeyboard.current) return
    stage.current?.querySelector<HTMLElement>('[data-slot]')?.focus()
  }, [moves])

  const lit = new Set(aimed ? [...aimed.covered, ...cellsIn(aimed.lines, size)] : [])
  const squares = game.cells.map((paint, i): GridSquare => ({
    says: paint ? 'full' : 'empty',
    look: paint ? 'full' : 'empty',
    color: paint ? paintColor(look, paint) : undefined,
    lit: lit.has(i),
  }))

  const word = cheer(last)
  const reached = milestone(last, record, rivals)
  const flat = (hidden: boolean) => (
    <div className={hidden ? undefined : 'bp-flat'}>
      <SquareGrid label="Board" columns={size} squares={squares} hidden={hidden} onPick={pickSquare} onAim={setAim} />
      <HandButtons game={game} look={look} picked={picked} hidden={hidden} onPick={pick} onFocus={setFocused} />
    </div>
  )

  return (
    <main className="play-screen bp-play" data-status={game.status} data-moves={game.moves}>
      <header className="play-top">
        <button type="button" className="btn btn-round" aria-label="Back" onClick={onMenu}>
          <span aria-hidden="true">←</span>
        </button>
        <div className="bp-score" role="img" aria-label={`Score ${game.score}, best ${Math.max(record, game.score)}`}>
          <span className="bp-face" key={word ? `cheer-${last?.id}` : 'still'} data-cheer={word ? true : undefined} data-over={over || undefined}>
            <Avatar animal={profile.avatar} size="sm" />
          </span>
          <strong key={game.score}>{game.score.toLocaleString('en')}</strong>
          <span className="bp-best">
            <span>👑</span> {Math.max(record, game.score).toLocaleString('en')}
          </span>
        </div>
        <button type="button" className="btn btn-round" aria-label="How to play" onClick={onHelp}>
          <span aria-hidden="true">?</span>
        </button>
      </header>

      <div ref={stage} className="play-stage">
        {draws3d ? (
          <>
            <MomentBoundary fallback={null} onFail={() => setDraws3d(false)}>
              <Suspense fallback={<p className="play-loading">Getting ready…</p>}>
                <Stage
                  game={game}
                  last={last}
                  theme={profile.theme}
                  picked={picked}
                  focused={focused}
                  aimed={aimed}
                  party={reached !== null}
                  calm={calm}
                  onDrop={(slot, at) => {
                    byKeyboard.current = false
                    return drop(slot, at)
                  }}
                  onMiss={() => setRefused(true)}
                  onPick={(slot) => pick(slot, false)}
                  onAim={setAim}
                  onSquare={(square) => {
                    byKeyboard.current = false
                    pickSquare(square)
                  }}
                />
              </Suspense>
            </MomentBoundary>
            {flat(true)}
          </>
        ) : (
          flat(false)
        )}
        {last && (
          <p className="bp-cheer" key={last.id} aria-hidden="true" data-big={word ? true : undefined}>
            {word && <strong>{word}</strong>}
            <span>+{last.points}</span>
          </p>
        )}
      </div>

      <footer className="play-bottom">
        {reached && (
          <p className="bp-milestone" key={`reached-${last?.id}`} role="status">
            <span aria-hidden="true">{reached.emoji} </span>
            {reached.text}
          </p>
        )}
        <p className="play-news" role="status">
          {news(last, over, pickedShape && FAMILY_NAMES[pickedShape.family], refused)}
        </p>
      </footer>
    </main>
  )
}
