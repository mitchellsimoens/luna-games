import easy from './easy.json' with { type: 'json' }
import expert from './expert.json' with { type: 'json' }
import hard from './hard.json' with { type: 'json' }
import medium from './medium.json' with { type: 'json' }

export const LEVEL_IDS = ['easy', 'medium', 'hard', 'expert'] as const
export type LevelId = (typeof LEVEL_IDS)[number]

export interface Puzzle {
  /** See `engine/lot.ts` for how a lot is written. */
  lot: string
  /** The fewest moves that get the first car out. */
  fewest: number
}

const read = (rows: (string | number)[][]): readonly Puzzle[] => rows.map(([lot, fewest]) => ({ lot: String(lot), fewest: Number(fewest) }))

/** Made by `npm run gen:lots`. A save remembers puzzles by their place, so never reorder them: add new ones at the end. */
export const PUZZLES: Readonly<Record<LevelId, readonly Puzzle[]>> = { easy: read(easy), medium: read(medium), hard: read(hard), expert: read(expert) }
