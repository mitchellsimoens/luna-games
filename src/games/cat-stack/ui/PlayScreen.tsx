import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { SquareGrid, type GridSquare } from '../../../platform/play/SquareGrid'
import { canDraw3d, prefersReducedMotion } from '../../../platform/play/support'
import type { Profile } from '../../../platform/storage/profileRepo'
import { MomentBoundary } from '../../../platform/ui/MomentBoundary'
import { LOOKS } from '../content/looks'
import { OPPONENTS } from '../content/opponents'
import { landing, nearlyFour, type Match } from '../engine/match'
import { columnName, columnOf, lineFor, news } from './talk'
import { useMatch } from './useMatch'

const Stage = lazy(() => import('../scene/Stage'))
/** Time to see the four cats dance, before the end dialog. */
const END_MS = 2800

interface PlayScreenProps {
  initial: Match
  profile: Profile
  onTurn(match: Match): void
  /** The match is over and there was time to see it. */
  onEnded(): void
  onMenu(): void
  onHelp(): void
}

export function PlayScreen({ initial, profile, onTurn, onEnded, onMenu, onHelp }: PlayScreenProps) {
  const [calm] = useState(prefersReducedMotion)
  const [draws3d, setDraws3d] = useState(canDraw3d)
  const { match, theirs, myTurn, pick } = useMatch(initial, onTurn)
  const [mine, setMine] = useState<number | null>(null)
  const [refused, setRefused] = useState(false)
  const opponent = OPPONENTS[match.level]
  const over = match.status !== 'playing'
  const last = match.columns.at(-1)
  const help = match.level === 'easy'
  const aim = myTurn ? mine : theirs

  const ended = useRef(onEnded)
  useEffect(() => {
    ended.current = onEnded
  })
  useEffect(() => {
    if (!over) return
    const timer = setTimeout(() => ended.current(), END_MS)
    return () => clearTimeout(timer)
  }, [over])

  const choose = (column: number) => {
    if (myTurn) setRefused(!pick(column))
  }
  const aimAt = (column: number | null) => {
    setMine(column)
    if (column !== mine) setRefused(false)
  }

  const worried = useMemo(
    () => (help && !over ? [...nearlyFour(match.cells, 'me').cats, ...nearlyFour(match.cells, 'them').cats] : []),
    [help, over, match.cells],
  )
  const target = aim === null || over ? null : landing(match.cells, aim)
  const cats = LOOKS[profile.theme].cats
  const squares = match.cells.map((side, i): GridSquare => ({
    says: `${side === null ? 'empty' : side === 'me' ? 'your cat' : `${opponent.name}’s cat`}${match.line.includes(i) ? ', one of the four' : ''}`,
    shows: side && (side === 'me' ? '😺' : '😼'),
    look: worried.includes(i) ? 'worried' : undefined,
    color: side ? cats[side].fur : undefined,
    lit: i === target || match.line.includes(i),
  }))
  const flat = (hidden: boolean) => (
    <SquareGrid
      label="Board" columns={7} squares={squares} hidden={hidden}
      onPick={(square) => choose(columnOf(square))}
      onAim={(square) => aimAt(square === null ? null : columnOf(square))}
    />
  )

  return (
    <main className="play-screen cs-play" data-status={match.status} data-turns={match.columns.length}>
      <header className="play-top">
        <button type="button" className="btn btn-round" aria-label="Back" onClick={onMenu}>
          <span aria-hidden="true">←</span>
        </button>
        <div className="cs-opponent">
          <span className="cs-face" key={match.columns.length} data-thinking={(!myTurn && !over) || undefined} aria-hidden="true">
            {opponent.emoji}
          </span>
          <p className="cs-bubble" key={`says-${match.columns.length}`}>
            <strong>{opponent.name}</strong>
            {lineFor(opponent, match)}
          </p>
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
                  match={match} before={initial.columns.length} theme={profile.theme} myTurn={myTurn} aim={aim}
                  worried={worried} calm={calm} onAim={aimAt} onDrop={choose}
                />
              </Suspense>
            </MomentBoundary>
            {flat(true)}
          </>
        ) : (
          <div className="cs-flat">{flat(false)}</div>
        )}
      </div>

      <footer className="play-bottom">
        <p className="play-news" role="status">
          {/* The 3D board has no letters, so only screen readers hear which column it was. */}
          {match.turn === 'me' && !over && !refused && last !== undefined && (
            <span className="visually-hidden">{`${opponent.name} picked ${columnName(last)}. `}</span>
          )}
          {news({ match, name: opponent.name, refused, help })}
        </p>
      </footer>
    </main>
  )
}
