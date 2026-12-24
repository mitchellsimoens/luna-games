import { useState } from 'react'
import type { Profile } from '../../platform/storage/profileRepo'
import { LEVEL_TEXTS } from './content/levels'
import { LEVEL_IDS } from './content/puzzles'
import { loadSave, solvedAt } from './save'
import './card.css'

interface CardProps {
  profile: Profile
  onPlay(options: unknown): void
}

export function ParkingMuddleCard({ profile, onPlay }: CardProps) {
  const [save] = useState(() => loadSave(profile.id))
  const solved = LEVEL_IDS.reduce((sum, id) => sum + solvedAt(save, id), 0)
  const line = save.round
    ? `Puzzle ${save.round.puzzle + 1} on ${LEVEL_TEXTS[save.round.level].label} is waiting!`
    : solved > 0
      ? `You solved ${solved} ${solved === 1 ? 'puzzle' : 'puzzles'}!`
      : 'Help the cat drive out.'
  return (
    <article className="parking-card card" aria-labelledby="parking-title">
      <div className="parking-art" aria-hidden="true">
        <i /><i /><i>🐱</i><i /><i />
      </div>
      <div className="parking-text">
        <h2 id="parking-title">Parking Muddle</h2>
        <p>{line}</p>
      </div>
      <button type="button" className="btn btn-primary" onClick={() => onPlay(null)}>
        <span aria-hidden="true">▶ </span>
        {save.round ? 'Continue' : 'Play'} Parking Muddle
      </button>
    </article>
  )
}
