import { useMemo, useState } from 'react'
import type { Profile } from '../../platform/storage/profileRepo'
import { createGameSaveRepo } from '../../platform/storage/gameSaveRepo'
import type { Difficulty } from './engine/types'
import { ANIMALS } from './game/animals'
import { isDifficultyUnlocked, levelForXp, EXPERT_UNLOCK_HARD_WINS } from './game/progression'
import { emptySave, hideSeekSaveSchema, HIDE_SEEK_SAVE_VERSION } from './game/save'
import './hide-seek-card.css'

export interface HideSeekOptions {
  difficulty: Difficulty
}

const DIFFICULTIES: ReadonlyArray<{ id: Difficulty; label: string; size: string }> = [
  { id: 'easy', label: 'Easy', size: '6×6' },
  { id: 'medium', label: 'Medium', size: '8×8' },
  { id: 'hard', label: 'Hard', size: '10×10' },
  { id: 'expert', label: 'Expert', size: '10×10' },
]

const saves = createGameSaveRepo('hide-seek', hideSeekSaveSchema, HIDE_SEEK_SAVE_VERSION)

interface HideSeekCardProps {
  profile: Profile
  onPlay(options: unknown): void
}

export function HideSeekCard({ profile, onPlay }: HideSeekCardProps) {
  const save = useMemo(() => saves.load(profile.id) ?? emptySave(), [profile.id])
  const [chosen, setChosen] = useState<Difficulty>('easy')

  const level = levelForXp(save.xp)
  const next = ANIMALS.find((a) => a.unlockLevel > level)
  const expertOpen = isDifficultyUnlocked(save, 'expert')
  const selected = DIFFICULTIES.find((d) => d.id === chosen) ?? DIFFICULTIES[0]
  const hardWinsLeft = Math.max(0, EXPERT_UNLOCK_HARD_WINS - save.stats.hard.won)

  return (
    <article className="game-card card" aria-labelledby="hs-title">
      <header className="game-card-head">
        <span className="game-art" aria-hidden="true">🐱</span>
        <div>
          <h2 id="hs-title">Hide &amp; Seek Cats</h2>
          <p className="game-card-sub">
            Level {level} ·{' '}
            {next ? (
              <span>
                <span aria-hidden="true">{next.emoji} </span>
                {next.name} next at level {next.unlockLevel}
              </span>
            ) : (
              <span>🎉 Every animal unlocked!</span>
            )}
          </p>
        </div>
      </header>

      <div className="difficulty-row" role="group" aria-label="Difficulty">
        {DIFFICULTIES.map((d) => {
          const locked = d.id === 'expert' && !expertOpen
          return (
            <button
              key={d.id}
              type="button"
              className="difficulty"
              aria-pressed={chosen === d.id}
              disabled={locked}
              onClick={() => setChosen(d.id)}
            >
              <span>{d.label}</span>
              <small>
                {d.size}
                {locked && <span aria-label=", locked"> 🔒</span>}
              </small>
            </button>
          )
        })}
      </div>
      {!expertOpen && (
        <p className="unlock-hint">
          Win {hardWinsLeft} more Hard {hardWinsLeft === 1 ? 'puzzle' : 'puzzles'} to unlock Expert.
        </p>
      )}

      <button
        type="button"
        className="btn btn-primary play-btn"
        onClick={() => onPlay({ difficulty: selected.id } satisfies HideSeekOptions)}
      >
        <span aria-hidden="true">▶ </span>Play {selected.label}
      </button>
    </article>
  )
}
