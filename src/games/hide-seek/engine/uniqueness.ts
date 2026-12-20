/**
 * Finds valid cat placements (one per row, column and region; no two cats
 * touching, diagonals included) as row→col arrays, stopping once `limit` are found.
 */
export function findSolutions(n: number, regions: number[], limit = 2): number[][] {
  const found: number[][] = [];
  const cols: number[] = [];

  const place = (row: number, usedCols: number, usedRegions: number, prevCol: number): void => {
    if (row === n) {
      found.push([...cols]);
      return;
    }
    for (let c = 0; c < n && found.length < limit; c++) {
      const colBit = 1 << c;
      if (usedCols & colBit) continue;
      if (prevCol >= 0 && Math.abs(c - prevCol) <= 1) continue;
      const regionBit = 1 << regions[row * n + c];
      if (usedRegions & regionBit) continue;
      cols.push(c);
      place(row + 1, usedCols | colBit, usedRegions | regionBit, c);
      cols.pop();
    }
  };

  if (limit > 0) place(0, 0, 0, -1);
  return found;
}

/** Counts valid placements, stopping early once `limit` is reached. */
export function countSolutions(n: number, regions: number[], limit = 2): number {
  return findSolutions(n, regions, limit).length;
}
