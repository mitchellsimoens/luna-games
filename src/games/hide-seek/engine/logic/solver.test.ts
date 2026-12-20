import { describe, expect, it } from 'vitest';
import { applyDeduction, type LogicBoard, type Tier } from './state';
import { nextDeduction, solveLogically } from './solver';
import { TECHNIQUES } from './techniques';
import { BLANK6, R6, boardFrom } from './testBoards';
import { FIXTURE_6, UNIQUE_6, generateUniquePuzzle } from '../testFixtures';
import { countSolutions } from '../uniqueness';

const freshBoard = (n: number, regions: number[]): LogicBoard => ({ n, regions, marks: new Array(n * n).fill('unknown') });
const TIER_RANK: Record<Tier, number> = { basic: 0, intermediate: 1, advanced: 2 };

describe('solveLogically', () => {
  it('solves the unique 6x6 fixture', () => {
    expect(countSolutions(UNIQUE_6.n, UNIQUE_6.regions)).toBe(1);
    const r = solveLogically(UNIQUE_6.n, UNIQUE_6.regions);
    expect(r.solved).toBe(true);
    expect(r.maxTierUsed).not.toBeNull();
  });

  it('does not claim to solve a non-unique puzzle', () => {
    expect(solveLogically(FIXTURE_6.n, FIXTURE_6.regions).solved).toBe(false);
  });

  it('with maxTier basic only uses basic steps', () => {
    const r = solveLogically(UNIQUE_6.n, UNIQUE_6.regions, 'basic');
    expect(r.steps.every((s) => s.tier === 'basic')).toBe(true);
  });

  it('is sound: no deduction ever eliminates a solution cell (200 random unique puzzles)', () => {
    let checked = 0;
    for (let seed = 1; checked < 200 && seed < 3000; seed++) {
      const n = 5 + (seed % 4); // 5..8
      const p = generateUniquePuzzle(n, seed);
      if (!p) continue;
      checked++;
      let b = freshBoard(p.n, p.regions);
      const sol = new Set(p.solution.map((c, r) => r * p.n + c));
      const { steps } = solveLogically(p.n, p.regions);
      for (const d of steps) {
        for (const e of d.eliminate) expect(sol.has(e), `seed ${seed} ${d.technique}`).toBe(false);
        for (const c of d.place) expect(sol.has(c), `seed ${seed} ${d.technique} place`).toBe(true);
        b = applyDeduction(b, d);
      }
    }
    expect(checked).toBe(200);
  });

  it('is sound on 10x10 puzzles and fast', () => {
    let checked = 0;
    for (let seed = 1; checked < 3 && seed < 600; seed++) {
      const p = generateUniquePuzzle(10, seed);
      if (!p) continue;
      checked++;
      const sol = new Set(p.solution.map((c, r) => r * 10 + c));
      const t0 = performance.now();
      const { steps } = solveLogically(10, p.regions);
      expect(performance.now() - t0).toBeLessThan(1000);
      for (const d of steps) for (const e of d.eliminate) expect(sol.has(e)).toBe(false);
    }
    expect(checked).toBeGreaterThan(0);
  });
});

describe('contradiction', () => {
  it('is sound and fires on partially solved boards of random puzzles', () => {
    const contradiction = TECHNIQUES.find((t) => t.id === 'contradiction')!;
    let fired = 0;
    let checked = 0;
    for (let seed = 1; checked < 60 && seed < 2000; seed++) {
      const p = generateUniquePuzzle(6 + (seed % 3), seed);
      if (!p) continue;
      checked++;
      const sol = new Set(p.solution.map((c, r) => r * p.n + c));
      let b = freshBoard(p.n, p.regions);
      for (const step of solveLogically(p.n, p.regions).steps) {
        const d = contradiction.find(b);
        if (d) {
          fired++;
          expect(d).toMatchObject({ technique: 'contradiction', tier: 'advanced', place: [] });
          expect(d.eliminate).toHaveLength(1);
          expect(sol.has(d.eliminate[0]), `seed ${seed}`).toBe(false);
          expect(d.because).toHaveLength(1);
        }
        b = applyDeduction(b, step);
      }
    }
    expect(fired).toBeGreaterThan(0);
  });
});

describe('nextDeduction', () => {
  it('never returns a tier above maxTier', () => {
    for (const maxTier of ['basic', 'intermediate'] as Tier[]) {
      let b = freshBoard(UNIQUE_6.n, UNIQUE_6.regions);
      for (let i = 0; i < 100; i++) {
        const d = nextDeduction(b, maxTier);
        if (!d) break;
        expect(TIER_RANK[d.tier]).toBeLessThanOrEqual(TIER_RANK[maxTier]);
        b = applyDeduction(b, d);
      }
    }
  });

  it('basic finds nothing where intermediate finds pigeonhole', () => {
    const b = boardFrom(R6, BLANK6.map((m, i) => (i === 3 ? 'x.....' : m)));
    expect(nextDeduction(b, 'basic')).toBeNull();
    expect(nextDeduction(b, 'intermediate')?.technique).toBe('pigeonhole');
  });
});
