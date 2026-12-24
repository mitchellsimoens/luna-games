import { useState } from 'react'
import type { Profile } from '../../platform/storage/profileRepo'
import { OPPONENTS } from './content/opponents'
import { loadSave, totalWins } from './save'
import './card.css'

interface CardProps {
  profile: Profile
  onPlay(options: unknown): void
}

export function SplashFleetCard({ profile, onPlay }: CardProps) {
  const [save] = useState(() => loadSave(profile.id))
  const wins = totalWins(save)
  const line = save.match
    ? `${OPPONENTS[save.match.level].name} is waiting for you!`
    : wins > 0
      ? `${wins} ${wins === 1 ? 'win' : 'wins'} so far`
      : 'Find the hidden friends before they find yours.'
  return (
    <article className="splash-fleet-card card" aria-labelledby="splash-fleet-title">
      <div className="splash-fleet-art" aria-hidden="true">🐳</div>
      <div className="splash-fleet-text">
        <h2 id="splash-fleet-title">Splash Fleet</h2>
        <p>{line}</p>
      </div>
      <button type="button" className="btn btn-primary" onClick={() => onPlay(null)}>
        <span aria-hidden="true">▶ </span>
        {save.match ? 'Continue' : 'Play'} Splash Fleet
      </button>
    </article>
  )
}
