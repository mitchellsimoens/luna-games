import type { CSSProperties } from 'react'
import { ANIMALS, type AnimalId } from '../../games/hide-seek/game/animals'

interface AvatarProps {
  animal: AnimalId
  size?: 'sm' | 'md' | 'lg'
}

/** Emoji animal on a theme-coloured disc (decorative; the name is always shown next to it). */
export function Avatar({ animal, size = 'md' }: AvatarProps) {
  const index = Math.max(0, ANIMALS.findIndex((a) => a.id === animal))
  const found = ANIMALS[index]
  const style = { '--avatar-bg': `var(--region-${(index * 2 + 1) % 10})` } as CSSProperties
  return (
    <span className={`avatar avatar-${size}`} style={style} aria-hidden="true">
      {found?.emoji ?? '🐾'}
    </span>
  )
}
