import { useState } from 'react'
import type { Profile } from '../../platform/storage/profileRepo'
import { DECKS } from './content/decks'
import { LEVEL_TEXTS } from './content/levels'
import { loadSave, totalWon } from './save'
import './card.css'

interface CardProps {
  profile: Profile
  onPlay(options: unknown): void
}

export function PawSolitaireCard({ profile, onPlay }: CardProps) {
  const [save] = useState(() => loadSave(profile.id))
  const won = totalWon(save)
  const line = save.round
    ? `Your cards on ${LEVEL_TEXTS[save.round.level].label} are waiting!`
    : won > 0
      ? `You brought everybody home ${won} ${won === 1 ? 'time' : 'times'}!`
      : 'Bring all the cards home, ace to king.'
  return (
    <article className="solitaire-card card" aria-labelledby="solitaire-title">
      <div className="solitaire-art" aria-hidden="true">
        {DECKS[save.deck].royals.map((royal) => <i key={royal}>{royal}</i>)}
      </div>
      <div className="solitaire-text">
        <h2 id="solitaire-title">Paw Solitaire</h2>
        <p>{line}</p>
      </div>
      <button type="button" className="btn btn-primary" onClick={() => onPlay(null)}>
        <span aria-hidden="true">▶ </span>
        {save.round ? 'Continue' : 'Play'} Paw Solitaire
      </button>
    </article>
  )
}
