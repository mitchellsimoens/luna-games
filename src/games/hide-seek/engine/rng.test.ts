import { describe, expect, it } from 'vitest';
import { createRng, randInt, shuffle } from './rng';

const take = (seed: number, k: number) => {
  const rng = createRng(seed);
  return Array.from({ length: k }, () => rng());
};

describe('createRng', () => {
  it('is deterministic for the same seed', () => {
    expect(take(42, 5)).toEqual(take(42, 5));
  });
  it('differs between seeds', () => {
    expect(take(1, 5)).not.toEqual(take(2, 5));
  });
  it('yields values in [0,1)', () => {
    for (const v of take(7, 200)) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('randInt', () => {
  it('stays within [0, max)', () => {
    const rng = createRng(3);
    for (let i = 0; i < 200; i++) {
      const v = randInt(rng, 6);
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(6);
    }
  });
});

describe('shuffle', () => {
  it('does not mutate input and returns a permutation', () => {
    const input = [1, 2, 3, 4, 5, 6, 7];
    const copy = [...input];
    const out = shuffle(createRng(9), input);
    expect(input).toEqual(copy);
    expect(out).not.toBe(input);
    expect([...out].sort((a, b) => a - b)).toEqual(copy);
  });
});
