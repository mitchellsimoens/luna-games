import { shuffle, type Rng } from './rng';

/**
 * Randomized backtracking: one column per row, columns unique, and no two
 * consecutive rows' columns within 1 of each other (no touching, incl. diagonal).
 */
export function placeSolution(n: number, rng: Rng): number[] {
  const cols = Array.from({ length: n }, (_, i) => i);
  const used = new Array<boolean>(n).fill(false);
  const sol: number[] = [];

  const place = (row: number): boolean => {
    if (row === n) return true;
    for (const c of shuffle(rng, cols)) {
      if (used[c]) continue;
      if (row > 0 && Math.abs(c - sol[row - 1]) < 2) continue;
      used[c] = true;
      sol.push(c);
      if (place(row + 1)) return true;
      sol.pop();
      used[c] = false;
    }
    return false;
  };

  if (!place(0)) throw new Error(`No valid solution placement for n=${n}`);
  return sol;
}
