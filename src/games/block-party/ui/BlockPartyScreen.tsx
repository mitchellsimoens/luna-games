import { useEffect, useState } from 'react'
import type { GameScreenProps } from '../../../platform/games/types'
import { Leaderboard } from '../../../platform/play/Leaderboard'
import { LevelPicker } from '../../../platform/play/LevelPicker'
import { rank } from '../../../platform/play/ranking'
import { Rules, type Rule } from '../../../platform/play/Rules'
import { nextSeed } from '../../../platform/play/seed'
import { createProfileRepo } from '../../../platform/storage/profileRepo'
import { Dialog } from '../../../platform/ui/Dialog'
import { StorageNotice } from '../../../platform/ui/StorageNotice'
import { LEVEL_TEXTS } from '../content/levels'
import { LEVEL_IDS, LEVELS, newGame, type Game, type LevelId } from '../engine/game'
import { loadSave, starsFor, storeSave, withGame, withNewGame, type BlockSave } from '../save'
import { PlayScreen } from './PlayScreen'
import '../../../platform/play/play.css'
import './blocks.css'

const RULES: readonly Rule[] = [
  { icon: '👆', text: 'Drag a block onto the board. Or tap it, and then tap a square.' },
  { icon: '✨', text: 'Fill a whole row or column and it clears.' },
  { icon: '🎁', text: 'Used all three blocks? You get three new ones.' },
  { icon: '🔥', text: 'Clear more lines at once, or in a row, for many more points.' },
  { icon: '😴', text: 'A gray, sleepy block does not fit right now. When none fits, the round is over.' },
]

interface Round {
  /** Changes with every round, so nothing of the old one is left on screen. */
  run: number
  initial: Game
}

/** Everybody's best score at a level. Read from their own saves, so nothing extra is stored. */
const rankingAt = (level: LevelId) => rank(createProfileRepo().list(), (p) => loadSave(p.id).stats[level].best)

export default function BlockPartyScreen({ profile, onExit, onScore }: GameScreenProps) {
  const [save, setSave] = useState(() => loadSave(profile.id))
  const [round, setRound] = useState<Round | null>(() => (save.game ? { run: 0, initial: save.game } : null))
  const [finished, setFinished] = useState<Game | null>(null)
  const [ended, setEnded] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)

  const update = (next: BlockSave) => {
    setSave(next)
    storeSave(profile.id, next)
  }

  const show = (initial: Game) => {
    setFinished(null)
    setEnded(false)
    setRound((r) => ({ run: (r?.run ?? 0) + 1, initial }))
  }
  const play = () => {
    const game = newGame(save.level, nextSeed())
    update(withNewGame(save, game))
    show(game)
  }
  const moved = (game: Game) => {
    // A finished round leaves the save before any stars are paid, so a reload cannot pay twice.
    update(withGame(save, game))
    if (game.status !== 'over') return
    setFinished(game)
    const stars = starsFor(game)
    if (stars > 0) onScore(stars)
  }

  // A new screen starts at its top.
  const showing = round ? 'play' : 'start'
  useEffect(() => {
    document.documentElement.scrollTop = 0
  }, [showing])

  const { level, game, stats, record } = save
  const { label } = LEVEL_TEXTS[level]
  const canContinue = game?.level === level

  return (
    <>
      {round ? (
        <PlayScreen
          key={round.run}
          initial={round.initial}
          profile={profile}
          record={record}
          rivals={rankingAt(round.initial.level).filter((r) => r.profile.id !== profile.id)}
          onMove={moved}
          onEnded={() => setEnded(true)}
          onMenu={() => setRound(null)}
          onHelp={() => setHelpOpen(true)}
        />
      ) : (
        <main className="play-start">
          <header className="play-top">
            <button type="button" className="btn btn-round" aria-label="Back to games" onClick={onExit}>
              <span aria-hidden="true">←</span>
            </button>
            <h1>Block Party</h1>
            <button type="button" className="btn btn-round" aria-label="How to play" onClick={() => setHelpOpen(true)}>
              <span aria-hidden="true">?</span>
            </button>
          </header>
          <LevelPicker
            title="How hard?"
            value={level}
            onChange={(next) => update({ ...save, level: next })}
            levels={LEVEL_IDS.map((id) => ({
              id,
              ...LEVEL_TEXTS[id],
              extra: `${LEVELS[id].size}×${LEVELS[id].size}${stats[id].best > 0 ? ` · 👑 ${stats[id].best.toLocaleString('en')}` : ''}`,
            }))}
          />
          <Leaderboard key={level} title={`Best on ${label}`} ranking={rankingAt(level)} me={profile.id} />
          <div className="play-go">
            {canContinue && (
              <button type="button" className="btn btn-primary" onClick={() => show(game)}>
                <span aria-hidden="true">▶ </span>Continue
              </button>
            )}
            <button type="button" className={canContinue ? 'btn' : 'btn btn-primary'} onClick={play}>
              {canContinue ? 'New round' : <><span aria-hidden="true">▶ </span>Play {label}</>}
            </button>
            {game && !canContinue && <p>This ends your round on {LEVEL_TEXTS[game.level].label}.</p>}
          </div>
        </main>
      )}

      {round && finished && ended && !helpOpen && (
        <Dialog
          title={finished.score > record ? 'Your best score!' : 'No more room!'}
          emoji={finished.score > record ? '🏆' : '🧱'}
          className="play-dialog"
        >
          <p className="dialog-score">
            <strong>{finished.score.toLocaleString('en')}</strong>
            {[
              finished.lines > 0 && `${finished.lines} ${finished.lines === 1 ? 'line' : 'lines'}`,
              starsFor(finished) > 0 && `⭐ +${starsFor(finished)}`,
            ].filter(Boolean).join(' · ')}
          </p>
          <Leaderboard title={`Best on ${LEVEL_TEXTS[finished.level].label}`} ranking={rankingAt(finished.level)} me={profile.id} />
          <div className="dialog-actions">
            <button type="button" className="btn btn-primary" autoFocus onClick={play}>
              Play again
            </button>
            <button type="button" className="btn" onClick={() => setRound(null)}>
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
