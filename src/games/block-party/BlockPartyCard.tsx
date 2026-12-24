import { useState } from 'react'
import type { Profile } from '../../platform/storage/profileRepo'
import { LEVEL_TEXTS } from './content/levels'
import { bestOf, loadSave } from './save'
import './card.css'

interface CardProps {
  profile: Profile
  onPlay(options: unknown): void
}

export function BlockPartyCard({ profile, onPlay }: CardProps) {
  const [save] = useState(() => loadSave(profile.id))
  const best = bestOf(save)
  const line = save.game
    ? `${save.game.score.toLocaleString('en')} points so far on ${LEVEL_TEXTS[save.game.level].label}`
    : best > 0
      ? `Your best score is ${best.toLocaleString('en')}`
      : 'Fit the blocks and clear the lines.'
  return (
    <article className="block-party-card card" aria-labelledby="block-party-title">
      <div className="block-party-art" aria-hidden="true">
        {[2, 0, 5, 1, 8].map((region, i) => (
          <i key={region} style={{ background: `var(--region-${region})`, gridArea: ['1 / 1', '2 / 1', '2 / 2', '3 / 2', '3 / 3'][i] }} />
        ))}
      </div>
      <div className="block-party-text">
        <h2 id="block-party-title">Block Party</h2>
        <p>{line}</p>
      </div>
      <button type="button" className="btn btn-primary" onClick={() => onPlay(null)}>
        <span aria-hidden="true">▶ </span>
        {save.game ? 'Continue' : 'Play'} Block Party
      </button>
    </article>
  )
}
