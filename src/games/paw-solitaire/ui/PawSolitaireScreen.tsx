import { useEffect, useState } from 'react'
import type { GameScreenProps } from '../../../platform/games/types'
import { Leaderboard } from '../../../platform/play/Leaderboard'
import { LevelPicker } from '../../../platform/play/LevelPicker'
import { rank } from '../../../platform/play/ranking'
import { Rules, type Rule } from '../../../platform/play/Rules'
import { nextSeed } from '../../../platform/play/seed'
import { StylePicker } from '../../../platform/play/StylePicker'
import { createProfileRepo } from '../../../platform/storage/profileRepo'
import { Dialog } from '../../../platform/ui/Dialog'
import { StorageNotice } from '../../../platform/ui/StorageNotice'
import { dealFor } from '../content/deals'
import { DECK_IDS, DECKS } from '../content/decks'
import { LEVEL_TEXTS } from '../content/levels'
import { LEVEL_IDS, type LevelId } from '../engine/levels'
import { HINT_COST, isDone, movesOf, newRound, pointsOf, replay, starsOf, type Round } from '../engine/round'
import { loadSave, payFor, storeSave, withRound, type SolitaireSave } from '../save'
import { DeckSample } from './DeckSample'
import { PlayScreen } from './PlayScreen'
import { movesText } from './talk'
import '../../../platform/play/play.css'
import './solitaire.css'

const RULES: readonly Rule[] = [
  { icon: '🏠', text: 'Bring every card home: ace first, then 2, 3, up to the king.' },
  { icon: '🔴', text: 'In a column, put a card on one that is one higher, and the other colour: red on black, black on red.' },
  { icon: '👑', text: 'Only a king may go to an empty place.' },
  { icon: '🎴', text: 'Nothing fits? Tap the pack for new cards. On Expert you may go through it only three times.' },
  { icon: '👆', text: 'Tap a card and it finds its place. Or drag it: the places where it fits light up.' },
  { icon: '↩️', text: 'Undo as often as you like. Every game can be won!' },
  { icon: '💡', text: `A hint shows a move that leads to a win. It costs ${HINT_COST} points, and hints cost stars.` },
]

/** Everybody's most points at a level. Read from their own saves, so nothing extra is stored. */
const rankingAt = (level: LevelId) => rank(createProfileRepo().list(), (p) => loadSave(p.id).stats[level].best)

export default function PawSolitaireScreen({ profile, onExit, onScore }: GameScreenProps) {
  const [save, setSave] = useState(() => loadSave(profile.id))
  const waiting = save.round && replay(save.round)
  /** `run` changes with every round, so nothing of the old one is left on screen. */
  const [playing, setPlaying] = useState<{ run: number; initial: Round } | null>(() => (waiting ? { run: 0, initial: waiting } : null))
  const [finished, setFinished] = useState<{ round: Round; record: boolean } | null>(null)
  const [ended, setEnded] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)

  const update = (next: SolitaireSave) => {
    setSave(next)
    storeSave(profile.id, next)
  }
  const show = (initial: Round) => {
    setFinished(null)
    setEnded(false)
    setPlaying((p) => ({ run: (p?.run ?? 0) + 1, initial }))
  }
  const play = () => {
    const round = newRound(save.level, dealFor(save.level, nextSeed()))
    update(withRound(save, round))
    show(round)
  }
  const changed = (round: Round) => {
    // A won round leaves the save before any stars are paid, so a reload cannot pay twice.
    const old = save.stats[round.level]
    update(withRound(save, round))
    if (!isDone(round)) return
    setFinished({ round, record: old.won > 0 && pointsOf(round) > old.best })
    onScore(payFor(round))
  }

  // A new screen starts at its top.
  const showing = playing ? 'play' : 'start'
  useEffect(() => {
    document.documentElement.scrollTop = 0
  }, [showing])

  const { level, stats, deck } = save
  const canContinue = waiting?.level === level
  const done = finished?.round

  return (
    <>
      {playing ? (
        <PlayScreen
          key={playing.run} initial={playing.initial} deck={deck} profile={profile} covered={helpOpen}
          onChange={changed} onEnded={() => setEnded(true)} onMenu={() => setPlaying(null)} onHelp={() => setHelpOpen(true)}
        />
      ) : (
        <main className="play-start">
          <header className="play-top">
            <button type="button" className="btn btn-round" aria-label="Back to games" onClick={onExit}>
              <span aria-hidden="true">←</span>
            </button>
            <h1>Paw Solitaire</h1>
            <button type="button" className="btn btn-round" aria-label="How to play" onClick={() => setHelpOpen(true)}>
              <span aria-hidden="true">?</span>
            </button>
          </header>
          <LevelPicker
            title="How hard?"
            value={level}
            onChange={(next) => update({ ...save, level: next })}
            levels={LEVEL_IDS.map((id) => {
              const { label, about, extra } = LEVEL_TEXTS[id]
              const { best } = stats[id]
              return { id, label, about, extra: `${extra}${best > 0 ? ` · 👑 ${best}` : ''}` }
            })}
          />
          <StylePicker
            title="Which cards?" value={deck} onChange={(next) => update({ ...save, deck: next })}
            styles={DECK_IDS.map((id) => ({ id, name: DECKS[id].name, sample: <DeckSample deck={id} /> }))}
          />
          <Leaderboard key={level} title={`Best on ${LEVEL_TEXTS[level].label}`} ranking={rankingAt(level)} me={profile.id} />
          <div className="play-go">
            {canContinue && (
              <button type="button" className="btn btn-primary" onClick={() => show(waiting)}>
                <span aria-hidden="true">▶ </span>Continue
              </button>
            )}
            <button type="button" className={canContinue ? 'btn' : 'btn btn-primary'} onClick={play}>
              {canContinue ? 'New game' : <><span aria-hidden="true">▶ </span>Play {LEVEL_TEXTS[level].label}</>}
            </button>
            {waiting && !canContinue && <p>This ends your game on {LEVEL_TEXTS[waiting.level].label}.</p>}
          </div>
        </main>
      )}

      {playing && done && ended && !helpOpen && (
        <Dialog title="Everybody is home!" emoji="🏠" className="play-dialog">
          <p className="ps-result" role="img" aria-label={`${starsOf(done)} of 3 stars`}>
            {[1, 2, 3].map((n) => <i key={n} data-lost={n > starsOf(done) || undefined}>⭐</i>)}
          </p>
          <p>
            {movesText(movesOf(done))}, {pointsOf(done)} points.{finished.record && ' That is your best!'}
          </p>
          <p className="dialog-score">
            <strong>⭐ +{payFor(done)}</strong>
          </p>
          <Leaderboard title={`Best on ${LEVEL_TEXTS[done.level].label}`} ranking={rankingAt(done.level)} me={profile.id} />
          <div className="dialog-actions">
            <button type="button" className="btn btn-primary" autoFocus onClick={play}>
              Play again
            </button>
            <button type="button" className="btn" onClick={() => setPlaying(null)}>
              Choose a level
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
