import type { Difficulty } from '../engine/types';

export interface DifficultyConfig {
  lives: number;
  hints: number;
  /** points for a guess that was already worked out */
  worked: number;
  /** points for a guess that was not worked out */
  guessed: number;
}

export const DIFFICULTY: Record<Difficulty, DifficultyConfig> = {
  easy: { lives: 5, hints: 3, worked: 100, guessed: 50 },
  medium: { lives: 3, hints: 2, worked: 150, guessed: 75 },
  hard: { lives: 3, hints: 1, worked: 200, guessed: 100 },
  expert: { lives: 2, hints: 0, worked: 300, guessed: 150 },
};

export const UNDO_LIMIT = 100;

/** Undo steps kept in a saved puzzle; fewer than UNDO_LIMIT so the save stays small. */
export const SAVED_UNDO_LIMIT = 20;
