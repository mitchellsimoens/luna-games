import { describe, expect, it } from 'vitest';
import { createRng } from './rng';
import { placeSolution } from './placement';
import { growRegions } from './regions';
import { countSolutions } from './uniqueness';
import { FIXTURE_6 } from './testFixtures';

function permutations(n: number): number[][] {
  const out: number[][] = [];
  const walk = (cur: number[], used: boolean[]) => {
    if (cur.length === n) {
      out.push(cur);
      return;
    }
    for (let c = 0; c < n; c++) {
      if (!used[c]) walk([...cur, c], used.map((u, i) => u || i === c));
    }
  };
  walk([], Array(n).fill(false));
  return out;
}

function bruteForce(n: number, regions: number[]): number {
  return permutations(n).filter((perm) => {
    const seen = new Set(perm.map((c, r) => regions[r * n + c]));
    if (seen.size !== n) return false;
    return perm.every((c, r) => r === 0 || Math.abs(c - perm[r - 1]) > 1);
  }).length;
}

describe('countSolutions', () => {
  it('matches brute force on the 6x6 fixture', () => {
    const expected = bruteForce(FIXTURE_6.n, FIXTURE_6.regions);
    expect(expected).toBeGreaterThanOrEqual(1);
    expect(countSolutions(FIXTURE_6.n, FIXTURE_6.regions, 1000)).toBe(expected);
  });

  it('matches brute force on 40 random boards (n = 5, 6)', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const n = seed % 2 === 0 ? 6 : 5;
      const rng = createRng(seed);
      const regions = growRegions(n, placeSolution(n, rng), rng);
      expect(countSolutions(n, regions, 1000)).toBe(bruteForce(n, regions));
    }
  });

  it('never returns more than the limit', () => {
    const empty = Array(25).fill(0).map((_, i) => i % 5); // column regions: many solutions? just cap
    expect(countSolutions(5, empty, 1)).toBeLessThanOrEqual(1);
    const rng = createRng(7);
    const regions = growRegions(6, placeSolution(6, rng), rng);
    expect(countSolutions(6, regions)).toBeLessThanOrEqual(2);
    expect(countSolutions(6, regions, 3)).toBeLessThanOrEqual(3);
  });

  it('counts a 10x10 board in <50ms (median of 50)', () => {
    const times: number[] = [];
    for (let seed = 1; seed <= 50; seed++) {
      const rng = createRng(seed);
      const regions = growRegions(10, placeSolution(10, rng), rng);
      const t0 = performance.now();
      countSolutions(10, regions);
      times.push(performance.now() - t0);
    }
    times.sort((a, b) => a - b);
    expect(times[25]).toBeLessThan(50);
  });
});
