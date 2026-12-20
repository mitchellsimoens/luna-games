import { describe, expect, it } from 'vitest';
import { createRng } from './rng';
import { placeSolution } from './placement';

describe('placeSolution', () => {
  for (const n of [6, 8, 10]) {
    it(`n=${n}: permutation with no adjacent-row touching`, () => {
      for (let s = 1; s <= 50; s++) {
        const sol = placeSolution(n, createRng(s));
        expect(sol).toHaveLength(n);
        expect([...sol].sort((a, b) => a - b)).toEqual(Array.from({ length: n }, (_, i) => i));
        for (let r = 0; r < n - 1; r++) {
          expect(Math.abs(sol[r] - sol[r + 1])).toBeGreaterThanOrEqual(2);
        }
      }
    });
  }
  it('is deterministic per seed', () => {
    expect(placeSolution(8, createRng(5))).toEqual(placeSolution(8, createRng(5)));
  });
});
