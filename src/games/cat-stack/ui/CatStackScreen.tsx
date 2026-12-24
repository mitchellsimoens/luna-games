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
import { OPPONENTS } from '../content/opponents'
import { LEVEL_IDS, newMatch, replay, type LevelId, type Match } from '../engine/match'
import { loadSave, starsFor, storeSave, whoBegins, withMatch, type CatSave } from '../save'
import { PlayScreen } from './PlayScreen'
import '../../../platform/play/play.css'
import './cats.css'

const RULES: readonly Rule[] = [
  { icon: '👆', text: 'Slide over the board to pick a column. Let go, and your cat drops in.' },
  { icon: '🐱', text: 'Get four of your cats in a row: across, up or slanting.' },
  { icon: '👀', text: 'Watch the other cats too, and get in their way!' },
  { icon: '🙀', text: 'On Easy, cats wiggle when they are close to four.' },
]

const ENDINGS = {
  won: { title: 'Four in a row!', emoji: '🏆' },
  lost: { title: 'So close!', emoji: '' },
  draw: { title: 'It’s a draw!', emoji: '😸' },
} as const

interface Round {
  /** Changes with every match, so nothing of the old one is left on screen. */
  run: number
  initial: Match
}

/** Everybody's wins at a level. Read from their own saves, so nothing extra is stored. */
const rankingAt = (level: LevelId) => rank(createProfileRepo().list(), (p) => loadSave(p.id).stats[level].won)

export default function CatStackScreen({ profile, onExit, onScore }: GameScreenProps) {
  const [save, setSave] = useState(() => loadSave(profile.id))
  const waiting = save.match && replay(save.match)
  const [round, setRound] = useState<Round | null>(() => (waiting ? { run: 0, initial: waiting } : null))
  const [finished, setFinished] = useState<Match | null>(null)
  const [ended, setEnded] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)

  const update = (next: CatSave) => {
    setSave(next)
    storeSave(profile.id, next)
  }
  const show = (initial: Match) => {
    setFinished(null)
    setEnded(false)
    setRound((r) => ({ run: (r?.run ?? 0) + 1, initial }))
  }
  const play = () => {
    const match = newMatch(save.level, nextSeed(), whoBegins(save))
    update(withMatch(save, match))
    show(match)
  }
  const turned = (match: Match) => {
    // A finished match leaves the save before any stars are paid, so a reload cannot pay twice.
    update(withMatch(save, match))
    if (match.status === 'playing') return
    setFinished(match)
    onScore(starsFor(match))
  }

  // A new screen starts at its top.
  const showing = round ? 'play' : 'start'
  useEffect(() => {
    document.documentElement.scrollTop = 0
  }, [showing])

  const { level, stats } = save
  const opponent = OPPONENTS[level]
  const canContinue = waiting?.level === level
  const ending = finished && finished.status !== 'playing' ? ENDINGS[finished.status] : null

  return (
    <>
      {round ? (
        <PlayScreen
          key={round.run}
          initial={round.initial}
          profile={profile}
          onTurn={turned}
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
            <h1>Cat Stack</h1>
            <button type="button" className="btn btn-round" aria-label="How to play" onClick={() => setHelpOpen(true)}>
              <span aria-hidden="true">?</span>
            </button>
          </header>
          <LevelPicker
            title="How hard? Pick who to play"
            value={level}
            onChange={(next) => update({ ...save, level: next })}
            levels={LEVEL_IDS.map((id) => {
              const { label, name, emoji, about } = OPPONENTS[id]
              const { won } = stats[id]
              return { id, label, about, extra: `${emoji} ${name}${won > 0 ? ` · 🏆 ${won}` : ''}` }
            })}
          />
          <Leaderboard key={level} title={`Wins against ${opponent.name}`} ranking={rankingAt(level)} me={profile.id} />
          <div className="play-go">
            {canContinue && (
              <button type="button" className="btn btn-primary" onClick={() => show(waiting)}>
                <span aria-hidden="true">▶ </span>Continue with {opponent.name}
              </button>
            )}
            <button type="button" className={canContinue ? 'btn' : 'btn btn-primary'} onClick={play}>
              {canContinue ? 'New game' : <><span aria-hidden="true">▶ </span>Play with {opponent.name}</>}
            </button>
            {waiting && !canContinue && <p>This ends your game with {OPPONENTS[waiting.level].name}.</p>}
          </div>
        </main>
      )}

      {round && finished && ended && ending && !helpOpen && (
        <Dialog title={ending.title} emoji={ending.emoji || OPPONENTS[finished.level].emoji} className="play-dialog">
          <p>
            {finished.status === 'won' && `You beat ${OPPONENTS[finished.level].name}!`}
            {finished.status === 'lost' && `${OPPONENTS[finished.level].name} got four first this time.`}
            {finished.status === 'draw' && 'Every window has a cat in it.'}
          </p>
          <p className="dialog-score">
            <strong>⭐ +{starsFor(finished)}</strong>
          </p>
          <Leaderboard title={`Wins against ${OPPONENTS[finished.level].name}`} ranking={rankingAt(finished.level)} me={profile.id} />
          <div className="dialog-actions">
            <button type="button" className="btn btn-primary" autoFocus onClick={play}>
              Play again
            </button>
            <button type="button" className="btn" onClick={() => setRound(null)}>
              Choose who to play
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
