import { describe, expect, it } from 'vitest';
import type { Puzzle } from '../engine/types';
import { DIFFICULTY } from './config';
import type { CellMark } from './reducer';
import { completionBonus, isWorkedOut } from './scoring';

const MAP = ['AAACCC', 'AACCEE', 'ADDCEE', 'FDDDEE', 'FFDDBE', 'FFBBBB'];
export const puzzle: Puzzle = {
  n: 6,
  regions: MAP.flatMap((row) => [...row].map((ch) => ch.charCodeAt(0) - 65)),
  solution: [1, 3, 5, 0, 2, 4],
  seed: 1,
  difficulty: 'easy',
};
const empty = (): CellMark[] => Array.from({ length: 36 }, () => 'empty');

describe('DIFFICULTY', () => {
  it('matches the spec table', () => {
    expect(DIFFICULTY).toEqual({
      easy: { lives: 5, hints: 3, worked: 100, guessed: 50 },
      medium: { lives: 3, hints: 2, worked: 150, guessed: 75 },
      hard: { lives: 3, hints: 1, worked: 200, guessed: 100 },
      expert: { lives: 2, hints: 0, worked: 300, guessed: 150 },
    });
  });
});

describe('completionBonus', () => {
  it('is 50 * lives * (worked / 100)', () => {
    expect(completionBonus('easy', 5)).toBe(250);
    expect(completionBonus('medium', 3)).toBe(225);
    expect(completionBonus('expert', 0)).toBe(0);
  });
});

describe('isWorkedOut', () => {
  it('is false on a blank board', () => {
    expect(isWorkedOut(puzzle, empty(), 1)).toBe(false);
  });

  it('is true once the rest of the row is X-ed', () => {
    const marks = empty();
    for (let c = 0; c < 6; c++) if (c !== 1) marks[c] = 'x';
    expect(isWorkedOut(puzzle, marks, 1)).toBe(true);
  });

  it('counts red cells as ruled out', () => {
    const marks = empty();
    for (let c = 0; c < 6; c++) if (c !== 1) marks[c] = c % 2 ? 'x' : 'red';
    expect(isWorkedOut(puzzle, marks, 1)).toBe(true);
  });

  it('counts cells eliminated by a found animal (row, col, region, touching)', () => {
    // found at row0 col1 (region A) eliminates the rest of row 0, col 1,
    // region A and the touching cells; row 1 col 3 (idx 9) is untouched
    const marks = empty();
    marks[1] = 'found';
    // cells of row 1 except col 3: (1,0) A, (1,1) col, (1,2) touching,
    // (1,4),(1,5) need X
    marks[10] = 'x';
    marks[11] = 'x';
    expect(isWorkedOut(puzzle, marks, 9)).toBe(true);
  });

  it('is false when another cell in every unit is still open', () => {
    const marks = empty();
    marks[1] = 'found';
    marks[10] = 'x';
    expect(isWorkedOut(puzzle, marks, 9)).toBe(false);
  });
});
