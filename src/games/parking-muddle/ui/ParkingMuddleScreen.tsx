import { useEffect, useState } from 'react'
import type { GameScreenProps } from '../../../platform/games/types'
import { Leaderboard } from '../../../platform/play/Leaderboard'
import { LevelPicker } from '../../../platform/play/LevelPicker'
import { rank } from '../../../platform/play/ranking'
import { Rules, type Rule } from '../../../platform/play/Rules'
import { createProfileRepo } from '../../../platform/storage/profileRepo'
import { Dialog } from '../../../platform/ui/Dialog'
import { StorageNotice } from '../../../platform/ui/StorageNotice'
import { LEVEL_TEXTS } from '../content/levels'
import { LEVEL_IDS, PUZZLES, type LevelId } from '../content/puzzles'
import { fewestOf, newRound, replay, starsOf, type Round } from '../engine/round'
import { loadSave, nextPuzzle, payFor, solvedAt, starsAt, storeSave, withRound, type ParkingSave } from '../save'
import { PlayScreen } from './PlayScreen'
import '../../../platform/play/play.css'
import './parking.css'

const RULES: readonly Rule[] = [
  { icon: '🐱', text: 'Help the cat’s red car drive out on the right.' },
  { icon: '👆', text: 'Slide a car forwards or back. Or tap it, and use the arrows.' },
  { icon: '🚧', text: 'Cars cannot turn, and cannot drive through each other.' },
  { icon: '⭐', text: 'Fewer moves, more stars. Driving the same car again is still one move.' },
  { icon: '💡', text: 'Stuck? A hint shows what to move, but costs the third star.' },
]

/** Everybody's stars at a level. Read from their own saves, so nothing extra is stored. */
const rankingAt = (level: LevelId) => rank(createProfileRepo().list(), (p) => starsAt(loadSave(p.id), level))

export default function ParkingMuddleScreen({ profile, onExit, onScore }: GameScreenProps) {
  const [save, setSave] = useState(() => loadSave(profile.id))
  const waiting = save.round && replay(save.round)
  /** `run` changes with every round, so nothing of the old one is left on screen. */
  const [playing, setPlaying] = useState<{ run: number; initial: Round } | null>(() => (waiting ? { run: 0, initial: waiting } : null))
  const [finished, setFinished] = useState<{ round: Round; pay: number } | null>(null)
  const [ended, setEnded] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)

  const update = (next: ParkingSave) => {
    setSave(next)
    storeSave(profile.id, next)
  }
  const show = (initial: Round) => {
    setFinished(null)
    setEnded(false)
    setPlaying((p) => ({ run: (p?.run ?? 0) + 1, initial }))
  }
  const play = (level: LevelId, puzzle: number) => {
    const round = newRound(level, puzzle)
    if (!round) return
    update(withRound(save, round))
    show(round)
  }
  const moved = (round: Round) => {
    // A solved round leaves the save before any stars are paid, so a reload cannot pay twice.
    const pay = round.out ? payFor(save, round) : 0
    update(withRound(save, round))
    if (!round.out) return
    setFinished({ round, pay })
    if (pay > 0) onScore(pay)
  }

  // A new screen starts at its top.
  const showing = playing ? 'play' : 'start'
  useEffect(() => {
    document.documentElement.scrollTop = 0
  }, [showing])

  const { level } = save
  const next = nextPuzzle(save, level)
  const canContinue = waiting?.level === level
  const done = finished?.round
  const after = done ? nextPuzzle(save, done.level, done.puzzle + 1) : 0

  return (
    <>
      {playing ? (
        <PlayScreen
          key={playing.run}
          initial={playing.initial}
          profile={profile}
          onRound={moved}
          onEnded={() => setEnded(true)}
          onMenu={() => setPlaying(null)}
          onHelp={() => setHelpOpen(true)}
        />
      ) : (
        <main className="play-start">
          <header className="play-top">
            <button type="button" className="btn btn-round" aria-label="Back to games" onClick={onExit}>
              <span aria-hidden="true">←</span>
            </button>
            <h1>Parking Muddle</h1>
            <button type="button" className="btn btn-round" aria-label="How to play" onClick={() => setHelpOpen(true)}>
              <span aria-hidden="true">?</span>
            </button>
          </header>
          <LevelPicker
            title="How hard?"
            value={level}
            onChange={(to) => update({ ...save, level: to })}
            levels={LEVEL_IDS.map((id) => ({
              id,
              ...LEVEL_TEXTS[id],
              extra: `${solvedAt(save, id)} of ${PUZZLES[id].length} solved`,
            }))}
          />
          <section>
            <h2 id="pm-puzzles">Pick a puzzle</h2>
            {canContinue && <p>Puzzle {waiting.puzzle + 1} is waiting. Another one ends it.</p>}
            <div className="pm-puzzles" role="group" aria-labelledby="pm-puzzles">
              {PUZZLES[level].map((_, i) => {
                const stars = save.stars[level][i] ?? 0
                return (
                  <button
                    key={i} type="button" data-solved={stars > 0 || undefined} data-next={i === (canContinue ? waiting.puzzle : next) || undefined}
                    aria-label={`Puzzle ${i + 1}, ${stars > 0 ? `${stars} ${stars === 1 ? 'star' : 'stars'}` : 'not solved yet'}`}
                    onClick={() => (canContinue && waiting.puzzle === i ? show(waiting) : play(level, i))}
                  >
                    {i + 1}
                    <small aria-hidden="true">{'⭐'.repeat(stars)}</small>
                  </button>
                )
              })}
            </div>
          </section>
          <Leaderboard key={level} title={`Stars on ${LEVEL_TEXTS[level].label}`} ranking={rankingAt(level)} me={profile.id} />
          <div className="play-go">
            {canContinue ? (
              <button type="button" className="btn btn-primary" onClick={() => show(waiting)}>
                <span aria-hidden="true">▶ </span>Continue puzzle {waiting.puzzle + 1}
              </button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={() => play(level, next)}>
                <span aria-hidden="true">▶ </span>Play puzzle {next + 1}
              </button>
            )}
            {waiting && !canContinue && <p>This ends your puzzle on {LEVEL_TEXTS[waiting.level].label}.</p>}
          </div>
        </main>
      )}

      {playing && done && ended && !helpOpen && (
        <Dialog title="The cat is out!" emoji="🚗" className="play-dialog">
          <p className="pm-result" role="img" aria-label={`${starsOf(done)} of 3 stars`}>
            {[1, 2, 3].map((n) => <i key={n} data-lost={n > starsOf(done) || undefined}>⭐</i>)}
          </p>
          <p>
            {done.moves.length} moves{done.moves.length === fewestOf(done) ? '. Nobody can do it in fewer!' : `. The fewest is ${fewestOf(done)}.`}
            {done.hinted && starsOf(done) === 2 && ' Without a hint you can get three stars.'}
          </p>
          {finished.pay > 0 && (
            <p className="dialog-score">
              <strong>⭐ +{finished.pay}</strong>
            </p>
          )}
          <div className="dialog-actions">
            <button type="button" className="btn btn-primary" autoFocus onClick={() => play(done.level, after)}>
              Puzzle {after + 1}
            </button>
            <button type="button" className="btn" onClick={() => play(done.level, done.puzzle)}>
              Again
            </button>
            <button type="button" className="btn" onClick={() => setPlaying(null)}>
              All puzzles
            </button>
          </div>
        </Dialog>
      )}
      {helpOpen && <Rules rules={RULES} onClose={() => setHelpOpen(false)} />}
      <div className="game-notice">
        <StorageNotice />
      </div>
    </>
  )
}
