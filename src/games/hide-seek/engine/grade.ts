import type { Difficulty } from './types';
import type { Tier } from './logic/state';
import { TIER_ORDER } from './logic/state';
import type { solveLogically } from './logic/solver';

export const DIFFICULTY_SIZE: Record<Difficulty, number> = { easy: 6, medium: 8, hard: 10, expert: 10 };

/** Highest solver tier a puzzle of this difficulty may use. */
export const TIER_CAP: Record<Difficulty, Tier> = {
  easy: 'basic',
  medium: 'intermediate',
  hard: 'intermediate',
  expert: 'advanced',
};

/** Easy: basic only. Medium/Hard: ≤ intermediate. Expert: must need an advanced step. */
export function gradeMatches(d: Difficulty, r: ReturnType<typeof solveLogically>): boolean {
  if (!r.solved) return false;
  if (d === 'expert') return r.maxTierUsed === 'advanced';
  if (r.maxTierUsed === null) return true;
  return TIER_ORDER.indexOf(r.maxTierUsed) <= TIER_ORDER.indexOf(TIER_CAP[d]);
}
