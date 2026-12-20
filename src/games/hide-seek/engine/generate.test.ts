import { describe, expect, it } from 'vitest';
import { generatePuzzle } from './generate';
import { DIFFICULTY_SIZE, gradeMatches } from './grade';
import { idx } from './grid';
import { solveLogically } from './logic/solver';
import { countSolutions } from './uniqueness';
import type { Difficulty, Puzzle } from './types';

const SEEDS = Array.from({ length: 10 }, (_, i) => i + 1);

function expectInvariants(d: Difficulty, seed: number, p: Puzzle) {
  const n = DIFFICULTY_SIZE[d];
  expect(p.n).toBe(n);
  expect(p.seed).toBe(seed);
  expect(p.difficulty).toBe(d);
  expect(p.regions).toHaveLength(n * n);
  expect(countSolutions(n, p.regions, 2)).toBe(1);
  expect(solveLogically(n, p.regions).solved).toBe(true);
  expect(gradeMatches(d, solveLogically(n, p.regions))).toBe(true);
  p.solution.forEach((col, r) => expect(p.regions[idx(n, r, col)]).toBe(r));
}

describe('generatePuzzle', () => {
  for (const d of ['easy', 'medium', 'hard'] as const) {
    it(`${d}: seeds 1..10 satisfy all invariants (>= 8 succeed)`, () => {
      let ok = 0;
      for (const seed of SEEDS) {
        const p = generatePuzzle(d, seed);
        if (!p) continue;
        ok++;
        expectInvariants(d, seed, p);
      }
      expect(ok).toBeGreaterThanOrEqual(8);
    }, 120_000);
  }

  // Success *rate* is measured with a generous deadline: the generator's own 2500ms deadline is
  // wall-clock, so a rate against it depends on machine speed (V8 coverage roughly halves it).
  // The success rate at the real 2500ms budget is reported by `npm run bench`, not asserted here.
  it('expert with Task 7 options: >= 9 of seeds 1..10 succeed, all invariants', () => {
    let ok = 0;
    for (const seed of SEEDS) {
      const p = generatePuzzle('expert', seed, { maxAttempts: 1000, deadlineMs: 20_000 });
      if (!p) continue;
      ok++;
      expectInvariants('expert', seed, p);
    }
    expect(ok).toBeGreaterThanOrEqual(9);
  }, 180_000);

  it('expert with the worker budget (2500ms) never takes 3000ms or more, success or not', () => {
    for (const seed of SEEDS) {
      const t0 = performance.now();
      generatePuzzle('expert', seed, { maxAttempts: 1000, deadlineMs: 2500 });
      expect(performance.now() - t0, `seed ${seed}`).toBeLessThan(3000);
    }
  }, 60_000);

  it('a short deadline returns within the deadline plus one attempt', () => {
    for (const seed of SEEDS) {
      const t0 = performance.now();
      generatePuzzle('expert', seed, { maxAttempts: 1000, deadlineMs: 300 });
      expect(performance.now() - t0, `seed ${seed}`).toBeLessThan(1000);
    }
  }, 30_000);

  it('is deterministic per (difficulty, seed)', () => {
    for (const d of ['easy', 'medium', 'hard', 'expert'] as const) {
      expect(generatePuzzle(d, 7)).toEqual(generatePuzzle(d, 7));
    }
  });

  it('honours deadlineMs and maxAttempts by returning null', () => {
    expect(generatePuzzle('expert', 1, { deadlineMs: 0 })).toBeNull();
    expect(generatePuzzle('expert', 1, { maxAttempts: 0 })).toBeNull();
  });
});
