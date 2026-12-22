import { useEffect, useState } from 'react'
import type { Profile } from '../../platform/storage/profileRepo'
import { loadProgress } from './progress'
import './card.css'

interface CardProps {
  profile: Profile
  onPlay(options: unknown): void
}

export function CornerCafeCard({ profile, onPlay }: CardProps) {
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
    <article className="corner-cafe-card card" aria-labelledby="corner-cafe-title">
      <div className="corner-cafe-art" aria-hidden="true">☕</div>
      <div className="corner-cafe-text">
        <h2 id="corner-cafe-title">Corner Café</h2>
        <p>{progress ? `${progress.goals} goals done · ${progress.happy} happy customers` : 'Make drinks and keep the tables tidy.'}</p>
      </div>
      <button type="button" className="btn btn-primary" onClick={() => onPlay(null)}>
        <span aria-hidden="true">▶ </span>
        {progress ? 'Continue' : 'Play'} Corner Café
      </button>
    </article>
  )
}
