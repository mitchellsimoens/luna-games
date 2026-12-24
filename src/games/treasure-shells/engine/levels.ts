export const LEVEL_IDS = ['easy', 'medium', 'hard', 'expert'] as const
export type LevelId = (typeof LEVEL_IDS)[number]

export interface Level {
  columns: number
  rows: number
  /** The crab comes after this many turns without a pair. */
  patience: number
  /** How far apart the two shells it swaps may be, in squares. */
  reach: number
  /** The most turns for three stars, and for two. Set with the scripted players in `player.test.ts`. */
  turns: readonly [three: number, two: number]
}

export const LEVELS: Readonly<Record<LevelId, Level>> = {
  easy: { columns: 4, rows: 3, patience: 4, reach: 1, turns: [11, 16] },
  medium: { columns: 4, rows: 4, patience: 3, reach: 1, turns: [15, 23] },
  hard: { columns: 5, rows: 4, patience: 3, reach: 2, turns: [20, 32] },
  expert: { columns: 6, rows: 5, patience: 2, reach: 9, turns: [33, 55] },
}
