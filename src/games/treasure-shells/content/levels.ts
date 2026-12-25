import type { LevelId } from '../engine/levels'

export const LEVEL_TEXTS: Readonly<Record<LevelId, { label: string; about: string }>> = {
  easy: { label: 'Easy', about: 'Few shells and a sleepy crab' },
  medium: { label: 'Medium', about: 'More shells to remember' },
  hard: { label: 'Hard', about: 'The crab walks further' },
  expert: { label: 'Expert', about: 'So many shells, one busy crab' },
}
