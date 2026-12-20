import type { Difficulty } from '../engine/types';
import { DIFFICULTY } from '../game/config';
import type { GameState } from '../game/reducer';

const BOARD_SIZE: Record<Difficulty, number> = { easy: 6, medium: 8, hard: 10, expert: 10 };

const inRange = (values: readonly number[], limit: number): boolean =>
  values.every((v) => Number.isInteger(v) && v >= 0 && v < limit);

/**
 * A save can be type-valid yet unplayable (hand-edited, truncated, from a buggy build).
 * Returns the state only when it is safe to resume, otherwise null so the caller starts fresh.
 */
export function usableInProgress(saved: { state: GameState } | null): GameState | null {
  if (!saved) return null;
  const s = saved.state;
  const { n, regions, solution, difficulty } = s.puzzle;
  const cells = n * n;
  const consistent =
    s.status === 'playing' &&
    n === BOARD_SIZE[difficulty] &&
    s.marks.length === cells &&
    regions.length === cells &&
    solution.length === n &&
    inRange(regions, n) &&
    inRange(solution, n) &&
    Number.isInteger(s.lives) &&
    Number.isInteger(s.hintsLeft) &&
    Number.isFinite(s.score) &&
    s.hintsLeft >= 0 &&
    s.score >= 0 &&
    s.lives >= 1 &&
    s.lives <= DIFFICULTY[difficulty].lives &&
    s.hintsLeft <= DIFFICULTY[difficulty].hints &&
    s.undo.every((snapshot) => snapshot.length === cells);
  return consistent ? s : null;
}
