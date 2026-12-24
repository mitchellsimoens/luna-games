import { useState } from 'react'
import type { Profile } from '../../platform/storage/profileRepo'
import { OPPONENTS } from './content/opponents'
import { loadSave, totalWins } from './save'
import './card.css'

interface CardProps {
  profile: Profile
  onPlay(options: unknown): void
}

export function CatStackCard({ profile, onPlay }: CardProps) {
  const [save] = useState(() => loadSave(profile.id))
  const wins = totalWins(save)
  const line = save.match
    ? `${OPPONENTS[save.match.level].name} is waiting for you!`
    : wins > 0
      ? `You won ${wins} ${wins === 1 ? 'time' : 'times'}!`
      : 'Get four cats in a row.'
  return (
    <article className="cat-stack-card card" aria-labelledby="cat-stack-title">
      <div className="cat-stack-art" aria-hidden="true">
        {['', '', '🐱', '', '🐱', '', '🐱', '', ''].map((cat, i) => <i key={i}>{cat}</i>)}
      </div>
      <div className="cat-stack-text">
        <h2 id="cat-stack-title">Cat Stack</h2>
        <p>{line}</p>
      </div>
      <button type="button" className="btn btn-primary" onClick={() => onPlay(null)}>
        <span aria-hidden="true">▶ </span>
        {save.match ? 'Continue' : 'Play'} Cat Stack
      </button>
    </article>
  )
}
