import type { LevelId } from '../engine/levels'

export const LEVEL_TEXTS: Readonly<Record<LevelId, { label: string; about: string; extra: string }>> = {
  easy: { label: 'Easy', about: 'You can see every card', extra: 'Turn 1' },
  medium: { label: 'Medium', about: 'Some cards are hiding', extra: 'Turn 1' },
  hard: { label: 'Hard', about: 'The pack turns three at a time', extra: 'Turn 3' },
  expert: { label: 'Expert', about: 'Only three times through the pack', extra: 'Turn 3 · 3 times' },
}
