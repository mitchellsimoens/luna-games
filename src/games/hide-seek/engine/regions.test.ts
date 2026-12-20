import { describe, expect, it } from 'vitest';
import { createRng } from './rng';
import { placeSolution } from './placement';
import { solutionCells } from './grid';
import { growRegions, isRegionConnected, perturbRegions } from './regions';

const SIZES = [6, 8, 10];
const SEEDS = Array.from({ length: 30 }, (_, i) => i + 1);

function expectValid(n: number, regions: number[], solution: number[]) {
  expect(regions).toHaveLength(n * n);
  for (const id of regions) {
    expect(Number.isInteger(id)).toBe(true);
    expect(id).toBeGreaterThanOrEqual(0);
    expect(id).toBeLessThan(n);
  }
  expect(new Set(regions).size).toBe(n);
  const cells = solutionCells(n, solution);
  cells.forEach((cell, k) => expect(regions[cell]).toBe(k));
  for (let k = 0; k < n; k++) expect(isRegionConnected(n, regions, k)).toBe(true);
}

describe('growRegions', () => {
  for (const n of SIZES) {
    it(`produces valid connected regions for ${n}x${n}`, () => {
      for (const seed of SEEDS) {
        const rng = createRng(seed);
        const solution = placeSolution(n, rng);
        expectValid(n, growRegions(n, solution, rng), solution);
      }
    });
  }

  it('varies shapes across seeds on 10x10', () => {
    const maxSizes = new Set<number>();
    for (const seed of SEEDS) {
      const rng = createRng(seed);
      const solution = placeSolution(10, rng);
      const regions = growRegions(10, solution, rng);
      const counts = new Array<number>(10).fill(0);
      regions.forEach((id) => counts[id]++);
      maxSizes.add(Math.max(...counts));
    }
    expect(maxSizes.size).toBeGreaterThanOrEqual(3);
  });
});

describe('isRegionConnected', () => {
  it('detects a disconnected region', () => {
    // 3x3-style check on n=3: region 0 at both ends of a row, separated by region 1
    const regions = [0, 1, 0, 2, 2, 2, 2, 2, 2];
    expect(isRegionConnected(3, regions, 0)).toBe(false);
    expect(isRegionConnected(3, regions, 1)).toBe(true);
  });
});

describe('perturbRegions', () => {
  for (const n of SIZES) {
    it(`changes exactly one cell and stays valid for ${n}x${n}`, () => {
      let moved = 0;
      for (const seed of SEEDS) {
        const rng = createRng(seed);
        const solution = placeSolution(n, rng);
        const regions = growRegions(n, solution, rng);
        const copy = [...regions];
        const next = perturbRegions(n, regions, solution, rng);
        expect(regions).toEqual(copy);
        if (next === null) continue;
        moved++;
        expectValid(n, next, solution);
        expect(next.filter((id, i) => id !== regions[i])).toHaveLength(1);
      }
      expect(moved).toBeGreaterThan(0);
    });
  }
});
