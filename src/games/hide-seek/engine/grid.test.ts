import { describe, expect, it } from 'vitest';
import { colOf, idx, neighbors8, rowOf, solutionCells } from './grid';

const asc = (a: number, b: number) => a - b;

describe('grid', () => {
  it('idx/rowOf/colOf round-trip', () => {
    const i = idx(6, 2, 4);
    expect(i).toBe(16);
    expect(rowOf(6, i)).toBe(2);
    expect(colOf(6, i)).toBe(4);
  });
  it('corner has 3 neighbors', () => {
    expect(neighbors8(6, idx(6, 0, 0)).sort(asc)).toEqual([1, 6, 7]);
  });
  it('center has 8 neighbors, excluding itself', () => {
    const c = idx(6, 2, 2);
    const ns = neighbors8(6, c);
    expect(ns).toHaveLength(8);
    expect(ns).not.toContain(c);
  });
  it('edge has 5 neighbors', () => {
    expect(neighbors8(6, idx(6, 0, 3))).toHaveLength(5);
  });
  it('solutionCells maps rows to cell indices', () => {
    expect(solutionCells(4, [1, 3, 0, 2])).toEqual([1, 7, 8, 14]);
  });
});
