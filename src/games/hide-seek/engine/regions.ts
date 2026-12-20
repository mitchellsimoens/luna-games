import { colOf, idx, rowOf, solutionCells } from './grid';
import { randInt, shuffle, type Rng } from './rng';

const UNASSIGNED = -1;

/** Orthogonal neighbors of a cell. */
function neighbors4(n: number, i: number): number[] {
  const r = rowOf(n, i);
  const c = colOf(n, i);
  const out: number[] = [];
  if (r > 0) out.push(idx(n, r - 1, c));
  if (r < n - 1) out.push(idx(n, r + 1, c));
  if (c > 0) out.push(idx(n, r, c - 1));
  if (c < n - 1) out.push(idx(n, r, c + 1));
  return out;
}

/** Unassigned cells orthogonally adjacent to `regionId`. */
function frontier(n: number, regions: number[], regionId: number): number[] {
  const seen = new Set<number>();
  regions.forEach((id, cell) => {
    if (id !== regionId) return;
    for (const nb of neighbors4(n, cell)) {
      if (regions[nb] === UNASSIGNED) seen.add(nb);
    }
  });
  return [...seen];
}

/** True when all cells of `regionId` form one orthogonally connected piece. */
export function isRegionConnected(n: number, regions: number[], regionId: number): boolean {
  const start = regions.indexOf(regionId);
  if (start === -1) return false;
  const total = regions.filter((id) => id === regionId).length;
  const visited = new Set<number>([start]);
  const stack = [start];
  while (stack.length > 0) {
    const cur = stack.pop() as number;
    for (const nb of neighbors4(n, cur)) {
      if (regions[nb] === regionId && !visited.has(nb)) {
        visited.add(nb);
        stack.push(nb);
      }
    }
  }
  return visited.size === total;
}

/** Grow n connected regions, region k seeded at solution cell k. */
export function growRegions(n: number, solution: number[], rng: Rng): number[] {
  const regions = new Array<number>(n * n).fill(UNASSIGNED);
  solutionCells(n, solution).forEach((cell, k) => {
    regions[cell] = k;
  });
  // Skewed per-region growth weights so some regions grow much faster.
  const weights = Array.from({ length: n }, () => rng() ** 3 + 0.02);

  let remaining = n * n - n;
  while (remaining > 0) {
    const options = weights
      .map((weight, k) => ({ k, weight, cells: frontier(n, regions, k) }))
      .filter((o) => o.cells.length > 0);
    if (options.length === 0) throw new Error('growRegions: unreachable cells');
    const total = options.reduce((sum, o) => sum + o.weight, 0);
    let pick = rng() * total;
    let chosen = options[options.length - 1];
    for (const o of options) {
      pick -= o.weight;
      if (pick < 0) {
        chosen = o;
        break;
      }
    }
    regions[chosen.cells[randInt(rng, chosen.cells.length)]] = chosen.k;
    remaining--;
  }
  return regions;
}

/** Move one non-solution boundary cell to an adjacent region; null if no legal move. */
export function perturbRegions(
  n: number,
  regions: number[],
  solution: number[],
  rng: Rng,
): number[] | null {
  const solutionSet = new Set(solutionCells(n, solution));
  const moves: Array<[number, number]> = [];
  regions.forEach((id, cell) => {
    if (solutionSet.has(cell)) return;
    const targets = new Set(neighbors4(n, cell).map((nb) => regions[nb]));
    targets.delete(id);
    for (const target of targets) moves.push([cell, target]);
  });
  for (const [cell, target] of shuffle(rng, moves)) {
    const donor = regions[cell];
    const next = regions.map((id, i) => (i === cell ? target : id));
    if (isRegionConnected(n, next, donor)) return next;
  }
  return null;
}

/**
 * Move one cell to an orthogonally adjacent region. Null unless the cell is not
 * a solution cell, the target touches it, and the donor region stays connected.
 */
export function reassignCell(
  n: number,
  regions: number[],
  solution: number[],
  cell: number,
  toRegion: number,
): number[] | null {
  const donor = regions[cell];
  if (donor === toRegion) return null;
  if (solutionCells(n, solution).includes(cell)) return null;
  if (!neighbors4(n, cell).some((nb) => regions[nb] === toRegion)) return null;
  const next = regions.map((id, i) => (i === cell ? toRegion : id));
  return isRegionConnected(n, next, donor) ? next : null;
}
