import type { Difficulty } from '../engine/types';

export interface HideSeekGameOptions {
  difficulty: Difficulty;
  /** Reproduces a puzzle; comes from the `?seed=` URL parameter (E2E, future friend sharing). */
  seed?: number;
}

export interface GameRequest {
  difficulty: Difficulty;
  seed?: number;
}

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
  expert: 'Expert',
};

const isDifficulty = (v: unknown): v is Difficulty => typeof v === 'string' && v in DIFFICULTY_LABEL;
const isSeed = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;

function seedFromUrl(search: string): number | undefined {
  const raw = new URLSearchParams(search).get('seed');
  if (raw === null || !/^\d+$/.test(raw)) return undefined;
  const seed = Number(raw);
  return isSeed(seed) ? seed : undefined;
}

/** `options` arrives as `unknown` from the router, so check it rather than trust it. */
export function readRequest(options: unknown, search: string): GameRequest {
  const given = typeof options === 'object' && options !== null ? (options as Record<string, unknown>) : {};
  const difficulty = isDifficulty(given.difficulty) ? given.difficulty : 'easy';
  const seed = isSeed(given.seed) ? given.seed : seedFromUrl(search);
  return seed === undefined ? { difficulty } : { difficulty, seed };
}
