import { describe, expect, it } from 'vitest';
import easy from './fallback/easy.json';
import expert from './fallback/expert.json';
import hard from './fallback/hard.json';
import medium from './fallback/medium.json';
import { generatePuzzle } from './generate';
import type { Puzzle } from './types';

/** Every rule a finished puzzle must obey, checked on the answer itself (not on how it was built). */
function ruleBreaks(p: Pick<Puzzle, 'n' | 'regions' | 'solution'>): string[] {
  const { n, regions, solution } = p;
  const animals = solution.map((col, row) => ({ row, col }));
  const problems: string[] = [];
  if (new Set(solution).size !== n) problems.push('two animals share a column');
  const regionsUsed = animals.map(({ row, col }) => regions[row * n + col]);
  if (new Set(regionsUsed).size !== n) problems.push('two animals share a color');
  for (const a of animals) {
    for (const b of animals) {
      if (a.row < b.row && Math.abs(a.row - b.row) <= 1 && Math.abs(a.col - b.col) <= 1) {
        problems.push(`animals at r${a.row}c${a.col} and r${b.row}c${b.col} touch`);
      }
    }
  }
  return problems;
}

describe('puzzle rules: one per row, column and color; no two animals touch (sides or corners)', () => {
  it('the checker itself catches a diagonal touch', () => {
    const regions = Array.from({ length: 16 }, (_, i) => i % 4);
    expect(ruleBreaks({ n: 4, regions, solution: [0, 1, 3, 2] })).toContain('animals at r0c0 and r1c1 touch');
  });

  const bundled = { easy, medium, hard, expert } as Record<string, Puzzle[]>;
  for (const [difficulty, puzzles] of Object.entries(bundled)) {
    it(`all ${puzzles.length} bundled ${difficulty} puzzles obey every rule`, () => {
      for (const p of puzzles) expect(ruleBreaks(p), `seed ${p.seed}`).toEqual([]);
    });
  }

  it('freshly generated easy, medium and hard puzzles obey every rule', () => {
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      for (let seed = 1; seed <= 25; seed++) {
        const p = generatePuzzle(difficulty, seed, { maxAttempts: 1000, deadlineMs: 2500 });
        if (p) expect(ruleBreaks(p), `${difficulty} seed ${seed}`).toEqual([]);
      }
    }
  });
});
