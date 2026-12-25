import { useEffect, useMemo, useState } from 'react'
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
import { LEVEL_TEXTS } from '../content/levels'
import { SET_IDS, TILE_SETS } from '../content/tiles'
import { LEVEL_IDS, type LevelId } from '../engine/levels'
import { COST, isDone, newRound, pointsOf, replay, starsOf, type Round } from '../engine/round'
import { loadSave, payFor, storeSave, withRound, type MahjongSave } from '../save'
import { PlayScreen } from './PlayScreen'
import { TileSample } from './TileSample'
import '../../../platform/play/play.css'
import './mahjong.css'

const RULES: readonly Rule[] = [
  { icon: '🀄', text: 'Find two tiles with the same picture, and tap both.' },
  { icon: '👈', text: 'You can take a tile when nothing lies on it, and its left or its right side is free.' },
  { icon: '🦋', text: 'Take the picture under the butterfly for extra points. In a row they bring more and more!' },
  { icon: '🤔', text: 'But look out: the butterfly’s pair is not always the best one to take first.' },
  { icon: '🔀', text: `No pairs left? Shuffle for ${COST.shuffle} points, or undo for ${COST.undo}.` },
  { icon: '💡', text: `A hint shows a pair for ${COST.hint} points. Hints and shuffles cost stars.` },
]

/** Everybody's most points at a level. Read from their own saves, so nothing extra is stored. */
const rankingAt = (level: LevelId) => rank(createProfileRepo().list(), (p) => loadSave(p.id).stats[level].best)

export default function MahjongGardenScreen({ profile, onExit, onScore }: GameScreenProps) {
  const [save, setSave] = useState(() => loadSave(profile.id))
  /** `run` changes with every round, so nothing of the old one is left on screen. */
  const [playing, setPlaying] = useState<{ run: number; initial: Round } | null>(() => {
    const initial = save.round && replay(save.round)
    return initial && { run: 0, initial }
  })
  /** Only the first page asks for it: replaying a long round after every tap would be a waste. */
  const waiting = useMemo(() => (playing ? null : save.round && replay(save.round)), [playing, save.round])
  const [finished, setFinished] = useState<{ round: Round; record: boolean } | null>(null)
  const [ended, setEnded] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)

  const update = (next: MahjongSave) => {
    setSave(next)
    storeSave(profile.id, next)
  }
  const show = (initial: Round) => {
    setFinished(null)
    setEnded(false)
    setPlaying((p) => ({ run: (p?.run ?? 0) + 1, initial }))
  }
  const play = () => {
    const round = newRound(save.level, nextSeed())
    update(withRound(save, round))
    show(round)
  }
  const changed = (round: Round) => {
    // A cleared round leaves the save before any stars are paid, so a reload cannot pay twice.
    const old = save.stats[round.level]
    update(withRound(save, round))
    if (!isDone(round)) return
    setFinished({ round, record: old.cleared > 0 && pointsOf(round) > old.best })
    onScore(payFor(round))
  }

  // A new screen starts at its top.
  const showing = playing ? 'play' : 'start'
  useEffect(() => {
    document.documentElement.scrollTop = 0
  }, [showing])

  const { level, stats, set } = save
  const canContinue = waiting?.level === level
  const done = finished?.round

  return (
    <>
      {playing ? (
        <PlayScreen
          key={playing.run} initial={playing.initial} set={set} profile={profile}
          onChange={changed} onEnded={() => setEnded(true)} onMenu={() => setPlaying(null)} onHelp={() => setHelpOpen(true)}
        />
      ) : (
        <main className="play-start">
          <header className="play-top">
            <button type="button" className="btn btn-round" aria-label="Back to games" onClick={onExit}>
              <span aria-hidden="true">←</span>
            </button>
            <h1>Mahjong Garden</h1>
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
            title="Which tiles?" value={set} onChange={(next) => update({ ...save, set: next })}
            styles={SET_IDS.map((id) => ({ id, name: TILE_SETS[id].name, sample: <TileSample set={id} /> }))}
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
        <Dialog title="Your garden blooms!" emoji="🌷" className="play-dialog">
          <p className="mg-result" role="img" aria-label={`${starsOf(done)} of 3 stars`}>
            {[1, 2, 3].map((n) => <i key={n} data-lost={n > starsOf(done) || undefined}>⭐</i>)}
          </p>
          <p>
            {pointsOf(done)} points.{finished.record && ' That is your best!'}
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
