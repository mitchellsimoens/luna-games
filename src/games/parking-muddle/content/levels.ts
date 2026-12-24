import type { LevelId } from './puzzles'

export const LEVEL_TEXTS: Readonly<Record<LevelId, { label: string; about: string }>> = {
  easy: { label: 'Easy', about: 'A few cars in the way' },
  medium: { label: 'Medium', about: 'Move one to move another' },
  hard: { label: 'Hard', about: 'A real traffic jam' },
  expert: { label: 'Expert', about: 'Think many moves ahead' },
}
