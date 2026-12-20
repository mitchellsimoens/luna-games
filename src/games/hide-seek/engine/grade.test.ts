import { describe, expect, it } from 'vitest';
import { DIFFICULTY_SIZE, gradeMatches } from './grade';
import type { Tier } from './logic/state';

const res = (solved: boolean, maxTierUsed: Tier | null) => ({ solved, maxTierUsed, steps: [] });

describe('gradeMatches', () => {
  it('sizes', () => {
    expect(DIFFICULTY_SIZE).toEqual({ easy: 6, medium: 8, hard: 10, expert: 10 });
  });
  it('easy needs basic only', () => {
    expect(gradeMatches('easy', res(true, 'basic'))).toBe(true);
    expect(gradeMatches('easy', res(true, 'intermediate'))).toBe(false);
    expect(gradeMatches('easy', res(true, 'advanced'))).toBe(false);
  });
  it('medium and hard allow up to intermediate', () => {
    for (const d of ['medium', 'hard'] as const) {
      expect(gradeMatches(d, res(true, 'basic'))).toBe(true);
      expect(gradeMatches(d, res(true, 'intermediate'))).toBe(true);
      expect(gradeMatches(d, res(true, 'advanced'))).toBe(false);
    }
  });
  it('expert requires advanced', () => {
    expect(gradeMatches('expert', res(true, 'advanced'))).toBe(true);
    expect(gradeMatches('expert', res(true, 'intermediate'))).toBe(false);
  });
  it('already-solved boards (no tier used) match every non-expert difficulty', () => {
    for (const d of ['easy', 'medium', 'hard'] as const) expect(gradeMatches(d, res(true, null))).toBe(true);
    expect(gradeMatches('expert', res(true, null))).toBe(false);
  });
  it('unsolved never matches', () => {
    for (const d of ['easy', 'medium', 'hard', 'expert'] as const) {
      expect(gradeMatches(d, res(false, 'basic'))).toBe(false);
    }
  });
});
