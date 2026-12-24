import { useState } from 'react'
import type { Profile } from '../../platform/storage/profileRepo'
import { LEVEL_TEXTS } from './content/levels'
import { loadSave, totalFinished } from './save'
import './card.css'

interface CardProps {
  profile: Profile
  onPlay(options: unknown): void
}

export function TreasureShellsCard({ profile, onPlay }: CardProps) {
  const [save] = useState(() => loadSave(profile.id))
  const finished = totalFinished(save)
  const line = save.round
    ? `Your shells on ${LEVEL_TEXTS[save.round.level].label} are waiting!`
    : finished > 0
      ? `You found all the treasure ${finished} ${finished === 1 ? 'time' : 'times'}!`
      : 'Find the pairs. Mind the crab!'
  return (
    <article className="treasure-card card" aria-labelledby="treasure-title">
      <div className="treasure-art" aria-hidden="true">
        <i>🐚</i><i>👑</i><i>🦀</i><i>🐚</i>
      </div>
      <div className="treasure-text">
        <h2 id="treasure-title">Treasure Shells</h2>
        <p>{line}</p>
      </div>
      <button type="button" className="btn btn-primary" onClick={() => onPlay(null)}>
        <span aria-hidden="true">▶ </span>
        {save.round ? 'Continue' : 'Play'} Treasure Shells
      </button>
    </article>
  )
}
