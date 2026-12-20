import { describe, expect, it } from 'vitest';
import { createRng } from './rng';
import { placeSolution } from './placement';
import { solutionCells } from './grid';
import { growRegions, isRegionConnected, perturbRegions, reassignCell } from './regions';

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

describe('reassignCell', () => {
  it('moves a non-solution boundary cell, keeping validity', () => {
    const rng = createRng(3);
    const solution = placeSolution(8, rng);
    const regions = growRegions(8, solution, rng);
    const solutionSet = new Set(solutionCells(8, solution));
    let moved = 0;
    regions.forEach((id, cell) => {
      for (let to = 0; to < 8; to++) {
        if (to === id) continue;
        const next = reassignCell(8, regions, solution, cell, to);
        if (next === null) continue;
        moved++;
        expect(solutionSet.has(cell)).toBe(false);
        expect(next[cell]).toBe(to);
        expect(next.filter((v, i) => v !== regions[i])).toHaveLength(1);
        expectValid(8, next, solution);
      }
    });
    expect(moved).toBeGreaterThan(0);
  });

  it('refuses solution cells, same-region, non-adjacent targets and disconnecting moves', () => {
    const rng = createRng(3);
    const solution = placeSolution(6, rng);
    const regions = growRegions(6, solution, rng);
    const sol0 = solutionCells(6, solution)[0];
    expect(reassignCell(6, regions, solution, sol0, (regions[sol0] + 1) % 6)).toBeNull();
    expect(reassignCell(6, regions, solution, 0, regions[0])).toBeNull();
    // 1x3 strip: moving the middle cell of region 0 to region 1 would split it
    const strip = [0, 0, 0, 1, 1, 1, 1, 1, 1];
    expect(reassignCell(3, strip, [0, 2, 0], 1, 1)).toBeNull();
    expect(reassignCell(3, [0, 0, 0, 1, 1, 1, 2, 2, 2], [0, 2, 0], 0, 2)).toBeNull();
  });
});
