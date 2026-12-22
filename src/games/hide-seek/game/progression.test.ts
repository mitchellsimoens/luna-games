import { describe, expect, it } from 'vitest';
import type { Puzzle } from '../engine/types';
import { ANIMALS } from '../../../platform/avatars/animals';
import { applyLoss, applyWin, isDifficultyUnlocked, levelForXp, xpForLevel } from './progression';
import { newGame } from './reducer';
import { emptySave, hideSeekSaveSchema, HIDE_SEEK_SAVE_VERSION } from './save';

const MAP = ['AAACCC', 'AACCEE', 'ADDCEE', 'FDDDEE', 'FFDDBE', 'FFBBBB'];
const puzzle: Puzzle = {
  n: 6,
  regions: MAP.flatMap((row) => [...row].map((ch) => ch.charCodeAt(0) - 65)),
  solution: [1, 3, 5, 0, 2, 4],
  seed: 1,
  difficulty: 'easy',
};

describe('animals', () => {
  it('lists ten animals with unlock levels 1,3,...,19', () => {
    expect(ANIMALS.map((a) => a.unlockLevel)).toEqual([1, 3, 5, 7, 9, 11, 13, 15, 17, 19]);
    expect(ANIMALS[0]).toEqual({ id: 'cat', emoji: '🐱', name: 'Cat', unlockLevel: 1 });
  });
});

describe('xp curve', () => {
  it('xpForLevel / levelForXp', () => {
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(2)).toBe(400);
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(399)).toBe(1);
    expect(levelForXp(400)).toBe(2);
  });
});

describe('applyWin / applyLoss', () => {
  it('crossing level 3 unlocks the dog', () => {
    const save = { ...emptySave(), xp: xpForLevel(3) - 10 };
    const { save: next, newlyUnlocked } = applyWin(save, 'easy', 50);
    expect(next.level).toBeGreaterThanOrEqual(3);
    expect(newlyUnlocked).toEqual(['dog']);
    expect(next.unlockedAnimals).toContain('dog');
  });

  it('updates stats and clears inProgress', () => {
    const save = { ...emptySave(), inProgress: { state: newGame(puzzle, 0) } };
    const { save: next, newlyUnlocked } = applyWin(save, 'easy', 40);
    expect(next.stats.easy).toEqual({ played: 1, won: 1, bestScore: 40 });
    expect(next.xp).toBe(40);
    expect(next.inProgress).toBeNull();
    expect(newlyUnlocked).toEqual([]);
    expect(applyWin(next, 'easy', 10).save.stats.easy.bestScore).toBe(40);
  });

  it('applyLoss increments played only', () => {
    const save = { ...emptySave(), inProgress: { state: newGame(puzzle, 0) } };
    const next = applyLoss(save, 'medium');
    expect(next.stats.medium).toEqual({ played: 1, won: 0, bestScore: 0 });
    expect(next.xp).toBe(0);
    expect(next.inProgress).toBeNull();
    expect(save.stats.medium.played).toBe(0);
  });
});

describe('isDifficultyUnlocked', () => {
  it('expert needs 5 hard wins', () => {
    const withHard = (won: number) => {
      const s = emptySave();
      return { ...s, stats: { ...s.stats, hard: { played: won, won, bestScore: 0 } } };
    };
    expect(isDifficultyUnlocked(withHard(4), 'expert')).toBe(false);
    expect(isDifficultyUnlocked(withHard(5), 'expert')).toBe(true);
    expect(isDifficultyUnlocked(emptySave(), 'hard')).toBe(true);
  });
});

describe('save schema', () => {
  it('version is 1 and empty save parses', () => {
    expect(HIDE_SEEK_SAVE_VERSION).toBe(1);
    expect(hideSeekSaveSchema.parse(emptySave())).toEqual(emptySave());
  });

  it('round-trips a mid-game state', () => {
    const state = { ...newGame(puzzle, 123), lives: 2, score: 15, lastPoints: 5, undo: [newGame(puzzle, 0).marks] };
    state.marks = state.marks.map((m, i) => (i === 1 ? 'found' : i === 2 ? 'x' : m));
    const save = { ...emptySave(), inProgress: { state } };
    const parsed = hideSeekSaveSchema.parse(JSON.parse(JSON.stringify(save)));
    expect(parsed).toEqual(save);
  });

  it('rejects garbage', () => {
    expect(hideSeekSaveSchema.safeParse({ xp: 'a' }).success).toBe(false);
  });
});
