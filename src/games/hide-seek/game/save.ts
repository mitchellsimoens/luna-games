import { z, type ZodType } from 'zod';
import type { Difficulty, Puzzle } from '../engine/types';
import { animalIdSchema, type AnimalId } from '../../../platform/avatars/animals';
import { SAVED_UNDO_LIMIT } from './config';
import type { CellMark, GameState } from './reducer';

export const HIDE_SEEK_SAVE_VERSION = 1;

export interface DifficultyStats {
  played: number;
  won: number;
  bestScore: number;
}

export interface HideSeekSave {
  xp: number;
  level: number;
  unlockedAnimals: AnimalId[];
  activeAnimal: AnimalId;
  stats: Record<Difficulty, DifficultyStats>;
  inProgress: { state: GameState } | null;
}

const count = z.number().int().nonnegative();
const difficultySchema = z.enum(['easy', 'medium', 'hard', 'expert']);
const cellMarkSchema: ZodType<CellMark> = z.enum(['empty', 'x', 'red', 'found', 'revealed']);

const puzzleSchema: ZodType<Puzzle> = z.object({
  n: z.number().int().positive(),
  regions: z.array(z.number().int().nonnegative()),
  solution: z.array(z.number().int().nonnegative()),
  seed: z.number(),
  difficulty: difficultySchema,
});

const gameStateSchema: ZodType<GameState> = z.object({
  puzzle: puzzleSchema,
  marks: z.array(cellMarkSchema),
  lives: count,
  hintsLeft: count,
  score: count,
  status: z.enum(['playing', 'won', 'lost']),
  undo: z.array(z.array(cellMarkSchema)),
  lastPoints: z.number().nullable(),
  startedAt: z.number(),
});

const statsSchema = z.object({ played: count, won: count, bestScore: count });

export const hideSeekSaveSchema: ZodType<HideSeekSave> = z.object({
  xp: count,
  level: z.number().int().min(1),
  unlockedAnimals: z.array(animalIdSchema),
  activeAnimal: animalIdSchema,
  stats: z.object({
    easy: statsSchema,
    medium: statsSchema,
    hard: statsSchema,
    expert: statsSchema,
  }),
  inProgress: z.object({ state: gameStateSchema }).nullable(),
});

const emptyStats = (): DifficultyStats => ({ played: 0, won: 0, bestScore: 0 });

export function emptySave(): HideSeekSave {
  return {
    xp: 0,
    level: 1,
    unlockedAnimals: ['cat'],
    activeAnimal: 'cat',
    stats: { easy: emptyStats(), medium: emptyStats(), hard: emptyStats(), expert: emptyStats() },
    inProgress: null,
  };
}

/** What goes to storage: the puzzle in progress keeps only its most recent undo steps. */
export function trimForSave(save: HideSeekSave): HideSeekSave {
  const inProgress = save.inProgress;
  if (!inProgress || inProgress.state.undo.length <= SAVED_UNDO_LIMIT) return save;
  return { ...save, inProgress: { state: { ...inProgress.state, undo: inProgress.state.undo.slice(-SAVED_UNDO_LIMIT) } } };
}
