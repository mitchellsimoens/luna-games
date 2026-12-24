import type { LevelId } from '../engine/game'

export const LEVEL_TEXTS: Readonly<Record<LevelId, { label: string; about: string }>> = {
  easy: { label: 'Easy', about: 'Small blocks that always fit' },
  medium: { label: 'Medium', about: 'All sorts of blocks' },
  hard: { label: 'Hard', about: 'Big blocks, less room' },
  expert: { label: 'Expert', about: 'A small board and no help' },
}
