import { describe, expect, it } from 'vitest';
import { createRng } from './rng';
import { placeSolution } from './placement';
import { growRegions } from './regions';
import { countSolutions, findSolutions } from './uniqueness';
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

  it('stops at the limit (fixture has 21 solutions)', () => {
    const { n, regions } = FIXTURE_6;
    expect(countSolutions(n, regions)).toBe(2);
    expect(countSolutions(n, regions, 5)).toBe(5);
    expect(countSolutions(n, regions, 1)).toBe(1);
    expect(countSolutions(n, regions, 0)).toBe(0);
  });

  it('returns 0 for a board with no solution', () => {
    const regions = Array(16).fill(0); // one region only: n distinct regions impossible
    expect(bruteForce(4, regions)).toBe(0);
    expect(countSolutions(4, regions, 1000)).toBe(0);
  });

  it('counts every 10x10 board in <50ms (50 boards)', () => {
    const times: number[] = [];
    for (let seed = 1; seed <= 50; seed++) {
      const rng = createRng(seed);
      const regions = growRegions(10, placeSolution(10, rng), rng);
      const t0 = performance.now();
      countSolutions(10, regions);
      times.push(performance.now() - t0);
    }
    expect(Math.max(...times)).toBeLessThan(50);
  });
});

describe('findSolutions', () => {
  it('agrees with countSolutions and returns valid distinct placements', () => {
    const { n, regions } = FIXTURE_6;
    const sols = findSolutions(n, regions, 1000);
    expect(sols).toHaveLength(countSolutions(n, regions, 1000));
    expect(new Set(sols.map((s) => s.join(','))).size).toBe(sols.length);
    for (const s of sols) {
      expect(new Set(s).size).toBe(n);
      expect(new Set(s.map((c, r) => regions[r * n + c])).size).toBe(n);
      s.forEach((c, r) => r > 0 && expect(Math.abs(c - s[r - 1])).toBeGreaterThan(1));
    }
  });

  it('respects the limit and returns [] for limit 0 or unsolvable boards', () => {
    const { n, regions } = FIXTURE_6;
    expect(findSolutions(n, regions, 3)).toHaveLength(3);
    expect(findSolutions(n, regions, 0)).toEqual([]);
    expect(findSolutions(4, Array(16).fill(0), 10)).toEqual([]);
  });

  it('matches countSolutions on random 8x8 boards', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const rng = createRng(seed);
      const regions = growRegions(8, placeSolution(8, rng), rng);
      expect(findSolutions(8, regions, 5)).toHaveLength(countSolutions(8, regions, 5));
    }
  });
});
