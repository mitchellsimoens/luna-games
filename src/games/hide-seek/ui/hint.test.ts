import { describe, expect, it } from 'vitest';
import { explainDeduction } from '../engine/logic/explain';
import { nextDeduction } from '../engine/logic/solver';
import { UNIQUE_6 } from '../engine/testFixtures';
import { gameReducer, newGame, type GameState } from '../game/reducer';
import { computeHint, toLogicBoard } from './hint';

const puzzle = { ...UNIQUE_6, seed: 1, difficulty: 'easy' as const };
const regionName = (id: number) => `R${id}`;
const solutionCell = (row: number) => row * 6 + puzzle.solution[row];

describe('toLogicBoard', () => {
  it('maps x and red to x, found to animal, empty to unknown', () => {
    let s = newGame(puzzle, 0);
    s = gameReducer(s, { type: 'toggleX', cell: 0 });
    s = gameReducer(s, { type: 'guess', cell: solutionCell(0) });
    s = gameReducer(s, { type: 'guess', cell: 2 }); // wrong → red
    const b = toLogicBoard(s);
    expect(b.marks[0]).toBe('x');
    expect(b.marks[solutionCell(0)]).toBe('animal');
    expect(b.marks[2]).toBe('x');
    expect(b.marks[35]).toBe('unknown');
  });
});

describe('toLogicBoard with a revealed animal', () => {
  it('places it like a found animal', () => {
    const blank = newGame(puzzle, 0);
    const s = { ...blank, marks: blank.marks.map((m, i) => (i === solutionCell(2) ? ('revealed' as const) : m)) };
    expect(toLogicBoard(s).marks[solutionCell(2)]).toBe('animal');
  });
});

describe('computeHint', () => {
  it('flags an X that sits on a solution cell (only possible in a save from before X-on-animal was a mistake)', () => {
    const blank = newGame(puzzle, 0);
    const s = { ...blank, marks: blank.marks.map((m, i) => (i === solutionCell(3) ? ('x' as const) : m)) };
    const hint = computeHint(s, regionName, 'cat');
    expect(hint).toMatchObject({
      kind: 'wrong-x',
      message: "One of your X's is hiding a cat!",
      cells: [solutionCell(3)],
      units: [],
      eliminate: [],
    });
  });

  it('otherwise explains the next deduction and highlights the because units', () => {
    const s = newGame(puzzle, 0);
    const d = nextDeduction(toLogicBoard(s))!;
    const hint = computeHint(s, regionName, 'cat');
    expect(hint?.message).toBe(explainDeduction(d, regionName, 'cat'));
    expect(hint?.units).toEqual(d.because);
    expect(hint?.kind).toBe(d.place.length > 0 ? 'place' : 'eliminate');
  });

  it('returns kind none when the puzzle is already complete', () => {
    let s: GameState = newGame(puzzle, 0);
    s = { ...s, marks: s.marks.map((_, i) => (puzzle.solution.some((c, r) => r * 6 + c === i) ? 'found' : 'x')) };
    expect(computeHint(s, regionName, 'cat')?.kind).toBe('none');
  });
});
