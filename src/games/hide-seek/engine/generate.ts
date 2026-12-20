import { DIFFICULTY_SIZE, gradeMatches, TIER_CAP } from './grade';
import { idx } from './grid';
import { solveLogically } from './logic/solver';
import { placeSolution } from './placement';
import { growRegions, perturbRegions, reassignCell } from './regions';
import { createRng, shuffle, type Rng } from './rng';
import type { Difficulty, Puzzle } from './types';
import { findSolutions } from './uniqueness';

const MAX_PERTURBATIONS = 30;
const DEFAULT_MAX_ATTEMPTS = 200;
const DEFAULT_DEADLINE_MS = 2500;

function adjacentRegions(n: number, regions: number[], cell: number): number[] {
  const r = Math.floor(cell / n);
  const c = cell % n;
  const out = new Set<number>();
  if (r > 0) out.add(regions[cell - n]);
  if (r < n - 1) out.add(regions[cell + n]);
  if (c > 0) out.add(regions[cell - 1]);
  if (c < n - 1) out.add(regions[cell + 1]);
  out.delete(regions[cell]);
  return [...out];
}

/**
 * Break an alternate solution: take a cell it uses (but the intended one doesn't)
 * and hand it to a neighbouring region that already holds another of its animals.
 */
function targetedMove(
  n: number,
  regions: number[],
  solution: number[],
  alternate: number[],
  rng: Rng,
): number[] | null {
  const altCells = alternate.map((col, r) => idx(n, r, col));
  const candidates = shuffle(
    rng,
    altCells.filter((_cell, r) => alternate[r] !== solution[r]),
  );
  const fallback: Array<[number, number]> = [];
  for (const cell of candidates) {
    for (const target of shuffle(rng, adjacentRegions(n, regions, cell))) {
      const holdsOther = altCells.some((other) => other !== cell && regions[other] === target);
      if (!holdsOther) {
        fallback.push([cell, target]);
        continue;
      }
      const next = reassignCell(n, regions, solution, cell, target);
      if (next) return next;
    }
  }
  for (const [cell, target] of fallback) {
    const next = reassignCell(n, regions, solution, cell, target);
    if (next) return next;
  }
  return null;
}

/** Perturb until exactly one solution remains; null if the budget runs out. */
function makeUnique(n: number, solution: number[], initial: number[], rng: Rng): number[] | null {
  let regions = initial;
  for (let i = 0; i <= MAX_PERTURBATIONS; i++) {
    const found = findSolutions(n, regions, 2);
    if (found.length === 1) return regions;
    if (i === MAX_PERTURBATIONS) return null;
    const alternate = found.find((s) => s.some((col, r) => col !== solution[r]));
    const next =
      (alternate && targetedMove(n, regions, solution, alternate, rng)) ??
      perturbRegions(n, regions, solution, rng);
    if (!next) return null;
    regions = next;
  }
  return null;
}

/**
 * Deterministic for (difficulty, seed) unless `deadlineMs` cuts the search short.
 * `deadlineMs` defaults to 2500 (the spec's 3s cap) and is checked once per attempt,
 * so a call may overshoot by one attempt. Returns null on failure; callers retry or fall back.
 */
export function generatePuzzle(
  difficulty: Difficulty,
  seed: number,
  opts: { maxAttempts?: number; deadlineMs?: number } = {},
): Puzzle | null {
  const { maxAttempts = DEFAULT_MAX_ATTEMPTS, deadlineMs = DEFAULT_DEADLINE_MS } = opts;
  const n = DIFFICULTY_SIZE[difficulty];
  const rng = createRng(seed);
  const start = performance.now();

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (performance.now() - start >= deadlineMs) return null;
    const solution = placeSolution(n, rng);
    const regions = makeUnique(n, solution, growRegions(n, solution, rng), rng);
    if (!regions) continue;
    const graded = solveLogically(n, regions, TIER_CAP[difficulty]);
    if (gradeMatches(difficulty, graded)) return { n, regions, solution, seed, difficulty };
  }
  return null;
}
