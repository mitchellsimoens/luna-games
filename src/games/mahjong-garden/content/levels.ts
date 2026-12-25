import type { LevelId } from '../engine/levels'

export const LEVEL_TEXTS: Readonly<Record<LevelId, { label: string; about: string; extra: string }>> = {
  easy: { label: 'Easy', about: 'A small pile. Stuck tiles are darker', extra: '36 to 40 tiles' },
  medium: { label: 'Medium', about: 'A cat, a house or a flower', extra: '66 to 72 tiles' },
  hard: { label: 'Hard', about: 'High piles. Look for yourself!', extra: '100 to 110 tiles' },
  expert: { label: 'Expert', about: 'A whole mountain of tiles', extra: '126 to 140 tiles' },
}
/** Levels where tiles that cannot be taken yet are darker. */
export const SHOWS_FREE: Readonly<Record<LevelId, boolean>> = { easy: true, medium: true, hard: false, expert: false }
