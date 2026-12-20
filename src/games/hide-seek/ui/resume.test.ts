import { describe, expect, it } from 'vitest';
import { UNIQUE_6 } from '../engine/testFixtures';
import { newGame, type GameState } from '../game/reducer';
import { usableInProgress } from './resume';

const puzzle = { ...UNIQUE_6, seed: 1, difficulty: 'easy' as const };
const good = (): GameState => newGame(puzzle, 5);

describe('usableInProgress', () => {
  it('accepts a consistent playing state', () => {
    const s = good();
    expect(usableInProgress({ state: s })).toBe(s);
  });

  it('rejects null', () => {
    expect(usableInProgress(null)).toBeNull();
  });

  it.each([
    ['marks too short', (s: GameState) => ({ ...s, marks: s.marks.slice(1) })],
    ['regions too short', (s: GameState) => ({ ...s, puzzle: { ...s.puzzle, regions: s.puzzle.regions.slice(1) } })],
    ['solution too short', (s: GameState) => ({ ...s, puzzle: { ...s.puzzle, solution: s.puzzle.solution.slice(1) } })],
    ['solution column out of range', (s: GameState) => ({ ...s, puzzle: { ...s.puzzle, solution: [9, 0, 3, 1, 5, 2] } })],
    ['region id out of range', (s: GameState) => ({ ...s, puzzle: { ...s.puzzle, regions: s.puzzle.regions.map(() => 7) } })],
    ['board size does not fit the difficulty', (s: GameState) => ({ ...s, puzzle: { ...s.puzzle, difficulty: 'hard' as const } })],
    ['already finished', (s: GameState) => ({ ...s, status: 'won' as const })],
    ['lives above the difficulty maximum', (s: GameState) => ({ ...s, lives: 99 })],
    ['fractional lives', (s: GameState) => ({ ...s, lives: 2.5 })],
    ['fractional hints', (s: GameState) => ({ ...s, hintsLeft: 0.5 })],
    ['non-finite score', (s: GameState) => ({ ...s, score: Infinity })],
    ['malformed undo snapshot', (s: GameState) => ({ ...s, undo: [['x' as const]] })],
  ])('rejects %s', (_name, mutate) => {
    expect(usableInProgress({ state: mutate(good()) })).toBeNull();
  });
});
