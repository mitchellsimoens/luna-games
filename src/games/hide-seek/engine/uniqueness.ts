/**
 * Counts valid cat placements (one per row, column and region; no two cats
 * touching, diagonals included), stopping early once `limit` is reached.
 */
export function countSolutions(n: number, regions: number[], limit = 2): number {
  let count = 0;

  const place = (row: number, usedCols: number, usedRegions: number, prevCol: number): void => {
    if (row === n) {
      count++;
      return;
    }
    for (let c = 0; c < n && count < limit; c++) {
      const colBit = 1 << c;
      if (usedCols & colBit) continue;
      if (prevCol >= 0 && Math.abs(c - prevCol) <= 1) continue;
      const regionBit = 1 << regions[row * n + c];
      if (usedRegions & regionBit) continue;
      place(row + 1, usedCols | colBit, usedRegions | regionBit, c);
    }
  };

  place(0, 0, 0, -1);
  return count;
}
