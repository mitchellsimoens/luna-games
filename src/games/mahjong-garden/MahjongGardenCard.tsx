import { useState, type CSSProperties } from 'react'
import type { Profile } from '../../platform/storage/profileRepo'
import { LEVEL_TEXTS } from './content/levels'
import { TILE_SETS } from './content/tiles'
import { loadSave, totalCleared } from './save'
import './card.css'

interface CardProps {
  profile: Profile
  onPlay(options: unknown): void
}

export function MahjongGardenCard({ profile, onPlay }: CardProps) {
  const [save] = useState(() => loadSave(profile.id))
  const cleared = totalCleared(save)
  const { pictures, back } = TILE_SETS[save.set]
  const line = save.round
    ? `Your tiles on ${LEVEL_TEXTS[save.round.level].label} are waiting!`
    : cleared > 0
      ? `You made ${cleared} ${cleared === 1 ? 'garden' : 'gardens'} bloom!`
      : 'Match the tiles, and flowers grow.'
  return (
    <article className="mahjong-card card" aria-labelledby="mahjong-title">
      <div className="mahjong-art" aria-hidden="true" style={{ '--back': back } as CSSProperties}>
        <i>{pictures[0].emoji}</i><i>{pictures[1].emoji}</i><i>{pictures[0].emoji}</i>
      </div>
      <div className="mahjong-text">
        <h2 id="mahjong-title">Mahjong Garden</h2>
        <p>{line}</p>
      </div>
      <button type="button" className="btn btn-primary" onClick={() => onPlay(null)}>
        <span aria-hidden="true">▶ </span>
        {save.round ? 'Continue' : 'Play'} Mahjong Garden
      </button>
    </article>
  )
}
