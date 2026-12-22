import { useEffect, useState } from 'react'
import type { Profile } from '../../platform/storage/profileRepo'
import { loadProgress } from './progress'
import './card.css'

interface CardProps {
  profile: Profile
  onPlay(options: unknown): void
}

export function HarborHouseCard({ profile, onPlay }: CardProps) {
  const [progress, setProgress] = useState(() => loadProgress(profile.id))
  useEffect(() => {
    // Coming back from the game, its last save lands just after this card first renders.
    let here = true
    queueMicrotask(() => here && setProgress(loadProgress(profile.id)))
    return () => {
      here = false
    }
  }, [profile.id])
  return (
    <article className="harbor-house-card card" aria-labelledby="harbor-house-title">
      <div className="harbor-house-art" aria-hidden="true">🛎️</div>
      <div className="harbor-house-text">
        <h2 id="harbor-house-title">Harbor House</h2>
        <p>{progress ? `${progress.goals} goals done · ${progress.happy} happy guests` : 'Run a little hotel by the sea.'}</p>
      </div>
      <button type="button" className="btn btn-primary" onClick={() => onPlay(null)}>
        <span aria-hidden="true">▶ </span>
        {progress ? 'Continue' : 'Play'} Harbor House
      </button>
    </article>
  )
}
