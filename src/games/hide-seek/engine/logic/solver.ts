import { applyDeduction, TIER_ORDER, type Deduction, type LogicBoard, type Tier } from './state';
import { TECHNIQUES } from './techniques';

/** The cheapest available deduction at or below maxTier, or null. */
export function nextDeduction(b: LogicBoard, maxTier: Tier = 'advanced'): Deduction | null {
  const limit = TIER_ORDER.indexOf(maxTier);
  for (const t of TECHNIQUES) {
    if (TIER_ORDER.indexOf(t.tier) > limit) continue;
    const found = t.find(b);
    if (found) return found;
  }
  return null;
}

export function solveLogically(
  n: number,
  regions: number[],
  maxTier: Tier = 'advanced',
): { solved: boolean; maxTierUsed: Tier | null; steps: Deduction[] } {
  let board: LogicBoard = { n, regions, marks: new Array<'unknown'>(n * n).fill('unknown') };
  const steps: Deduction[] = [];
  let maxTierUsed: Tier | null = null;
  const isSolved = (b: LogicBoard): boolean =>
    Array.from({ length: n }, (_, r) => b.marks.slice(r * n, r * n + n).includes('animal')).every(Boolean);

  while (!isSolved(board)) {
    const d = nextDeduction(board, maxTier);
    if (!d) break;
    steps.push(d);
    if (maxTierUsed === null || TIER_ORDER.indexOf(d.tier) > TIER_ORDER.indexOf(maxTierUsed)) maxTierUsed = d.tier;
    board = applyDeduction(board, d);
  }
  return { solved: isSolved(board), maxTierUsed, steps };
}
