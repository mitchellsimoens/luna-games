import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { MomentBoundary } from '../../../platform/ui/MomentBoundary'
import { OPPONENTS } from '../content/opponents'
import { WORLDS, type WorldId } from '../content/worlds'
import { movePiece, pieceAt, randomFleet, turnPiece } from '../engine/board'
import { LEVELS, type Match } from '../engine/match'
import { createRng } from '../../../platform/play/rng'
import { boxOf, cellsOf, type PieceId, type Placement } from '../engine/shapes'
import { EndDialog } from './EndDialog'
import { FlatBoard } from './FlatBoard'
import { myBoardLabel, mySquares, theirSquares } from './squares'
import { canDraw3d, prefersReducedMotion } from '../../../platform/play/support'
import { chatter, news } from './talk'
import { Tracker } from './Tracker'
import { CALM_PACE, PACE, useMatch } from './useMatch'

const Stage = lazy(() => import('../scene/Stage'))

interface PlayScreenProps {
  initial: Match
  worldId: WorldId
  /** Set once the match is over and counted. */
  result: { stars: number; best: boolean } | null
  onChange(match: Match): void
  onFinish(match: Match): void
  onAgain(): void
  onMenu(): void
  onHelp(): void
}

const clamp = (n: number, max: number) => Math.min(max, Math.max(0, n))

export function PlayScreen({ initial, worldId, result, onChange, onFinish, onAgain, onMenu, onHelp }: PlayScreenProps) {
  const [calm] = useState(prefersReducedMotion)
  const [draws3d, setDraws3d] = useState(canDraw3d)
  const pace = calm ? CALM_PACE : PACE
  const { match, flight, landed, myTurn, throwAt, arrange, start } = useMatch(initial, { pace, onChange, onFinish })
  const [aim, setAim] = useState<number | null>(null)
  const [bigReady, setBigReady] = useState(false)
  const [picked, setPicked] = useState<PieceId | null>(null)
  /** Counts refused moves, so the friend shakes its head each time. */
  const [refused, setRefused] = useState(0)
  const [noRoom, setNoRoom] = useState(false)
  const [mixes, setMixes] = useState(0)

  const world = WORLDS[worldId]
  const opponent = OPPONENTS[match.level]
  const { size, fleet } = LEVELS[match.level]
  const placing = match.status === 'placing'
  const over = match.status === 'won' || match.status === 'lost'
  const mine = match.boards.me
  const big = bigReady && match.gifts.me > 0

  const [keyboard, setKeyboard] = useState(false)
  const stage = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (keyboard && !placing) stage.current?.querySelector<HTMLElement>('[data-square="0"]')?.focus()
  }, [keyboard, placing])

  const [dialogOpen, setDialogOpen] = useState(false)
  useEffect(() => {
    if (!over) return
    const timer = setTimeout(() => setDialogOpen(true), pace.end)
    return () => clearTimeout(timer)
  }, [over, pace])

  const fire = (cell: number) => {
    if (throwAt({ cell, big })) setBigReady(false)
  }

  const change = (next: Placement[] | null) => {
    setNoRoom(!next)
    if (next) arrange(next)
    else setRefused((n) => n + 1)
  }
  const turn = (id: PieceId) => {
    setPicked(id)
    change(turnPiece(mine.pieces, size, id))
  }
  const move = (to: Placement) => {
    setPicked(to.id)
    change(movePiece(mine.pieces, size, to))
  }
  /** Keyboard, screen reader and flat board: pick a friend, then pick where it goes. */
  const pickSquare = (cell: number) => {
    const here = pieceAt(mine, cell)
    if (here && here.id !== picked) {
      setNoRoom(false)
      setPicked(here.id)
      return
    }
    const piece = mine.pieces.find((p) => p.id === picked)
    if (!piece) return
    const { w, h } = boxOf(piece.id, piece.turn)
    const to = { ...piece, x: clamp(cell % size, size - w), y: clamp(Math.floor(cell / size), size - h) }
    // Already there: it turns instead.
    if (to.x === piece.x && to.y === piece.y) turn(piece.id)
    else move(to)
  }
  const mixUp = () => {
    setPicked(null)
    // The match's seed keeps this repeatable in tests. After a reload the count starts again,
    // so skip the mix that is on the board already.
    const mix = (n: number) => randomFleet(size, fleet, createRng(match.seed + 7919 * n))
    const same = JSON.stringify(mix(mixes + 1)) === JSON.stringify(mine.pieces)
    const next = mixes + (same ? 2 : 1)
    setMixes(next)
    arrange(mix(next))
  }

  const pickedCells = useMemo(() => {
    const piece = placing ? mine.pieces.find((p) => p.id === picked) : undefined
    return piece ? (cellsOf(piece, size) ?? []) : []
  }, [placing, mine, picked, size])

  const now = { match, flight, landed, world, opponent }
  const myLabel = placing ? 'Your board' : myBoardLabel(mine, world)

  const boards = (hidden: boolean) => (
    <div className={hidden ? undefined : 'sf-flats'}>
      {!placing && (
        <FlatBoard
          label={`${opponent.name}’s board`}
          size={size}
          squares={theirSquares(match.boards.them, world, over)}
          hidden={hidden}
          onPick={fire}
          onAim={setAim}
        />
      )}
      <FlatBoard
        label={myLabel}
        size={size}
        squares={mySquares(mine, world)}
        hidden={hidden}
        picked={pickedCells}
        onPick={placing ? pickSquare : undefined}
        onAim={placing ? setAim : undefined}
      />
    </div>
  )

  return (
    <main className="sf-play" data-status={match.status} data-turn={match.turn}>
      <header className="sf-top">
        <button type="button" className="btn btn-round" aria-label="Back" onClick={onMenu}>
          <span aria-hidden="true">←</span>
        </button>
        <div className="sf-opponent">
          <span className="sf-face" aria-hidden="true" key={landed?.id ?? 0} data-thinking={(!myTurn && !placing && !over) || undefined}>
            {opponent.emoji}
          </span>
          <p className="sf-bubble" key={`say-${landed?.id ?? 0}-${match.status}`}>
            <strong>{opponent.name}</strong>
            {chatter(now)}
          </p>
        </div>
        <button type="button" className="btn btn-round" aria-label="How to play" onClick={onHelp}>
          <span aria-hidden="true">?</span>
        </button>
      </header>

      <div ref={stage} className="sf-stage">
        {draws3d ? (
          <>
            <MomentBoundary fallback={null} onFail={() => setDraws3d(false)}>
              <Suspense fallback={<p className="sf-loading">Getting ready…</p>}>
                <Stage
                  match={match}
                  world={world}
                  flight={flight}
                  landed={landed}
                  flyMs={pace.fly}
                  aim={aim}
                  big={big}
                  canThrow={myTurn}
                  picked={placing ? picked : null}
                  refused={refused}
                  calm={calm}
                  onThrow={fire}
                  onAim={setAim}
                  onMove={move}
                  onTurn={turn}
                />
              </Suspense>
            </MomentBoundary>
            {boards(true)}
          </>
        ) : (
          boards(false)
        )}
      </div>

      <footer className="sf-bottom">
        <p className="sf-news" role="status">
          {news(now, { picked, refused: noRoom })}
        </p>
        {placing ? (
          <div className="sf-actions">
            <button type="button" className="btn" onClick={mixUp}>
              <span aria-hidden="true">🔀 </span>Mix up
            </button>
            <button type="button" className="btn" disabled={!picked} onClick={() => picked && turn(picked)}>
              <span aria-hidden="true">↻ </span>Turn
            </button>
            <button type="button" className="btn btn-primary" onClick={(e) => {
                // Pressed with the keyboard: carry on from their board.
                setKeyboard(e.detail === 0)
                start()
              }}>
              Ready!
            </button>
          </div>
        ) : (
          <div className="sf-actions">
            <Tracker board={match.boards.them} world={world} label={`${opponent.name}’s friends`} />
            <button
              type="button"
              className="btn sf-big"
              aria-pressed={big}
              disabled={match.gifts.me < 1 || over}
              onClick={() => setBigReady((on) => !on)}
            >
              <span aria-hidden="true">💥</span> <span className="sf-big-words">Big Splash</span>
              <span className="sf-count" key={match.gifts.me}>
                {match.gifts.me}
              </span>
            </button>
          </div>
        )}
      </footer>
      {dialogOpen && result && (
        <EndDialog match={match} opponent={opponent} stars={result.stars} best={result.best} onAgain={onAgain} onMenu={onMenu} />
      )}
    </main>
  )
}
