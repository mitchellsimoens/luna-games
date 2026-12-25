export const LEVEL_IDS = ['easy', 'medium', 'hard', 'expert'] as const
export type LevelId = (typeof LEVEL_IDS)[number]

export interface Level {
  /** Cards turned from the pack at a time. */
  turn: 1 | 3
  /** Every card in the columns lies face up from the start. */
  open: boolean
  /** How often you may go through the pack. */
  passes: number
}

export const LEVELS: Readonly<Record<LevelId, Level>> = {
  easy: { turn: 1, open: true, passes: Infinity },
  medium: { turn: 1, open: false, passes: Infinity },
  hard: { turn: 3, open: false, passes: Infinity },
  expert: { turn: 3, open: false, passes: 3 },
}
