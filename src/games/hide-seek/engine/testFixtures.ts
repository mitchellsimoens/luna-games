import { createRng } from './rng';
import { placeSolution } from './placement';
import { growRegions, perturbRegions } from './regions';
import { countSolutions } from './uniqueness';

const FIXTURE_6_MAP = ['AAACCC', 'AACCEE', 'ADDCEE', 'FDDDEE', 'FFDDBE', 'FFBBBB'];

export const FIXTURE_6 = {
  n: 6,
  regions: FIXTURE_6_MAP.join('')
    .split('')
    .map((ch) => ch.charCodeAt(0) - 'A'.charCodeAt(0)),
  solution: [1, 3, 5, 0, 2, 4],
};

/** Random puzzle with exactly one solution, or null if the attempt budget runs out. */
export function generateUniquePuzzle(
  n: number,
  seed: number,
  attempts = 40,
): { n: number; regions: number[]; solution: number[] } | null {
  const rng = createRng(seed);
  const solution = placeSolution(n, rng);
  let regions = growRegions(n, solution, rng);
  for (let i = 0; i < attempts; i++) {
    if (countSolutions(n, regions, 2) === 1) return { n, regions, solution };
    const next = perturbRegions(n, regions, solution, rng);
    if (!next) return null;
    regions = next;
  }
  return null;
}

/** 6x6 puzzle verified (countSolutions === 1) to have exactly one solution; generated from seed 1. */
export const UNIQUE_6 = {
  n: 6,
  regions: [1, 0, 0, 0, 0, 4, 1, 1, 0, 2, 2, 4, 1, 1, 2, 2, 5, 4, 5, 3, 2, 5, 5, 4, 5, 5, 5, 5, 5, 4, 5, 5, 5, 5, 5, 5],
  solution: [4, 0, 3, 1, 5, 2],
};
