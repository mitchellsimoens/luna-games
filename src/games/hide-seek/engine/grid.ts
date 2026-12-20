import type { CellIndex } from './types';

export const idx = (n: number, r: number, c: number): CellIndex => r * n + c;
export const rowOf = (n: number, i: CellIndex): number => Math.floor(i / n);
export const colOf = (n: number, i: CellIndex): number => i % n;

export function neighbors8(n: number, i: CellIndex): CellIndex[] {
  const r = rowOf(n, i);
  const c = colOf(n, i);
  const out: CellIndex[] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < n && nc >= 0 && nc < n) out.push(idx(n, nr, nc));
    }
  }
  return out;
}

export function solutionCells(n: number, solution: number[]): CellIndex[] {
  return solution.map((col, row) => idx(n, row, col));
}
