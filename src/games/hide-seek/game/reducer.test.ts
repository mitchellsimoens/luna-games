import { describe, expect, it } from 'vitest';
import type { Puzzle } from '../engine/types';
import { gameReducer, isAnimalMark, newGame, type GameAction, type GameState } from './reducer';

const MAP = ['AAACCC', 'AACCEE', 'ADDCEE', 'FDDDEE', 'FFDDBE', 'FFBBBB'];
const base: Puzzle = {
  n: 6,
  regions: MAP.flatMap((row) => [...row].map((ch) => ch.charCodeAt(0) - 65)),
  solution: [1, 3, 5, 0, 2, 4],
  seed: 1,
  difficulty: 'easy',
};
const SOL = base.solution.map((c, r) => r * 6 + c); // [1, 9, 17, 18, 26, 34]

function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    Object.values(o).forEach(deepFreeze);
  }
  return o;
}
const run = (s: GameState, ...actions: GameAction[]): GameState =>
  actions.reduce((acc, a) => gameReducer(deepFreeze(acc), a), s);
const fresh = (p: Puzzle = base) => newGame(p, 1000);

describe('newGame', () => {
  it('starts from the difficulty config', () => {
    const s = fresh();
    expect(s).toMatchObject({ lives: 5, hintsLeft: 3, score: 0, status: 'playing', startedAt: 1000, lastPoints: null });
    expect(s.marks).toHaveLength(36);
    expect(s.marks.every((m) => m === 'empty')).toBe(true);
  });
});

describe('X marking (a tap)', () => {
  it('a tap toggles a black X on and off', () => {
    const on = run(fresh(), { type: 'toggleX', cell: 0 });
    expect(on.marks[0]).toBe('x');
    expect(run(on, { type: 'toggleX', cell: 0 }).marks[0]).toBe('empty');
  });

  it('a tap on an animal\'s tile is still just a black X: no life lost, nothing revealed', () => {
    const s = run(fresh(), { type: 'toggleX', cell: SOL[0] });
    expect(s.marks[SOL[0]]).toBe('x');
    expect(s.lives).toBe(5);
  });

  it('toggleX is a no-op on found and red cells (they are permanent)', () => {
    const s = run(fresh(), { type: 'guess', cell: SOL[0] }, { type: 'guess', cell: 0 });
    expect(s.marks[SOL[0]]).toBe('found');
    expect(s.marks[0]).toBe('red');
    const after = run(s, { type: 'toggleX', cell: SOL[0] }, { type: 'toggleX', cell: 0 });
    expect(after.marks).toEqual(s.marks);
  });

  it('paintX skips found/red and undo reverts the whole paint in one step', () => {
    const s = run(fresh(), { type: 'guess', cell: SOL[0] }, { type: 'guess', cell: 0 });
    const painted = run(s, { type: 'paintX', cells: [SOL[0], 0, 2, 3, 4], mode: 'add' });
    expect(painted.marks[SOL[0]]).toBe('found');
    expect(painted.marks[0]).toBe('red');
    expect([2, 3, 4].map((i) => painted.marks[i])).toEqual(['x', 'x', 'x']);
    const undone = run(painted, { type: 'undo' });
    expect([2, 3, 4].map((i) => undone.marks[i])).toEqual(['empty', 'empty', 'empty']);
  });

  it('a drag over an animal\'s tile puts an X there like anywhere else', () => {
    const s = run(fresh(), { type: 'paintX', cells: [0, SOL[0], 2], mode: 'add' });
    expect(s.marks.slice(0, 3)).toEqual(['x', 'x', 'x']);
    expect(s.lives).toBe(5);
  });

  it('paintX remove clears X cells only', () => {
    const s = run(fresh(), { type: 'guess', cell: 0 }, { type: 'paintX', cells: [2, 3], mode: 'add' }, { type: 'paintX', cells: [0, 2], mode: 'remove' });
    expect([s.marks[0], s.marks[2], s.marks[3]]).toEqual(['red', 'empty', 'x']);
  });

  it('paintX that changes nothing does not push undo', () => {
    expect(run(fresh(), { type: 'paintX', cells: [2], mode: 'remove' }).undo).toHaveLength(0);
  });
});

describe('a double-tap on a black X is a guess', () => {
  it('finds the animal when one is there', () => {
    const s = run(fresh(), { type: 'toggleX', cell: SOL[0] }, { type: 'guess', cell: SOL[0] });
    expect(s.marks[SOL[0]]).toBe('found');
    expect(s.lives).toBe(5);
  });

  it('shows a red X and costs a life when none is', () => {
    const s = run(fresh(), { type: 'toggleX', cell: 0 }, { type: 'guess', cell: 0 });
    expect(s.marks[0]).toBe('red');
    expect(s.lives).toBe(4);
  });
});

describe('guess', () => {
  it('correct unworked guess marks found and scores guessed points', () => {
    const s = run(fresh(), { type: 'guess', cell: SOL[0] });
    expect(s.marks[SOL[0]]).toBe('found');
    expect(s.score).toBe(50);
    expect(s.lastPoints).toBe(50);
    expect(s.lives).toBe(5);
  });

  it('scores worked points after X-ing the rest of the row', () => {
    const others = [0, 2, 3, 4, 5];
    const s = run(fresh(), { type: 'paintX', cells: others, mode: 'add' }, { type: 'guess', cell: SOL[0] });
    expect(s.score).toBe(100);
    expect(s.lastPoints).toBe(100);
  });

  it('wrong guess marks red, costs a life, keeps score', () => {
    const s = run(fresh(), { type: 'guess', cell: SOL[0] }, { type: 'guess', cell: 0 });
    expect(s.marks[0]).toBe('red');
    expect(s.lives).toBe(4);
    expect(s.score).toBe(50);
    expect(s.lastPoints).toBeNull();
  });

  it('a second guess on a red cell is a no-op', () => {
    const once = run(fresh(), { type: 'guess', cell: 0 });
    const twice = run(once, { type: 'guess', cell: 0 });
    expect(twice).toEqual(once);
    expect(twice.lives).toBe(4);
  });

  it('losing the last life sets status lost', () => {
    const p: Puzzle = { ...base, difficulty: 'expert' };
    const s = run(fresh(p), { type: 'guess', cell: 0 }, { type: 'guess', cell: 2 });
    expect(s.lives).toBe(0);
    expect(s.status).toBe('lost');
  });

  it('every action after won/lost is a no-op', () => {
    const lost = run(fresh({ ...base, difficulty: 'expert' }), { type: 'guess', cell: 0 }, { type: 'guess', cell: 2 });
    const actions: GameAction[] = [
      { type: 'toggleX', cell: 5 },
      { type: 'paintX', cells: [5], mode: 'add' },
      { type: 'guess', cell: SOL[0] },
      { type: 'undo' },
      { type: 'eraseAll' },
      { type: 'useHint' },
    ];
    for (const a of actions) expect(run(lost, a)).toBe(lost);
    const won = run(fresh(), ...SOL.map((cell): GameAction => ({ type: 'guess', cell })));
    for (const a of actions) expect(run(won, a)).toBe(won);
  });

  it('finding the last animal wins with the completion bonus', () => {
    // later guesses are deducible from earlier finds, so points vary per guess
    let s = fresh();
    let points = 0;
    for (const cell of SOL) {
      s = run(s, { type: 'guess', cell });
      points += s.lastPoints ?? 0;
    }
    expect(s.status).toBe('won');
    expect(points).toBe(450);
    expect(s.score).toBe(points + 250);
  });
});

describe('undo / eraseAll / hints', () => {
  it('undo never reverts a guess', () => {
    const s = run(fresh(), { type: 'toggleX', cell: 2 }, { type: 'guess', cell: SOL[0] }, { type: 'guess', cell: 0 });
    const u = run(s, { type: 'undo' });
    expect(u.marks[2]).toBe('empty');
    expect(u.marks[SOL[0]]).toBe('found');
    expect(u.marks[0]).toBe('red');
    expect(u.lives).toBe(s.lives);
    expect(u.score).toBe(s.score);
  });

  it('undo with empty stack is a no-op', () => {
    const s = fresh();
    expect(run(s, { type: 'undo' })).toBe(s);
  });

  it('eraseAll clears only X marks and is undoable', () => {
    const s = run(fresh(), { type: 'paintX', cells: [2, 3], mode: 'add' }, { type: 'guess', cell: SOL[0] }, { type: 'guess', cell: 0 });
    const erased = run(s, { type: 'eraseAll' });
    expect([erased.marks[2], erased.marks[3]]).toEqual(['empty', 'empty']);
    expect(erased.marks[SOL[0]]).toBe('found');
    expect(erased.marks[0]).toBe('red');
    const back = run(erased, { type: 'undo' });
    expect([back.marks[2], back.marks[3]]).toEqual(['x', 'x']);
  });

  it('caps the undo stack at 100', () => {
    let s = fresh();
    for (let i = 0; i < 150; i++) s = run(s, { type: 'toggleX', cell: 0 });
    expect(s.undo).toHaveLength(100);
  });

  it('useHint decrements to a floor of 0 and leaves score alone', () => {
    const p: Puzzle = { ...base, difficulty: 'hard' };
    const s = run(fresh(p), { type: 'useHint' }, { type: 'useHint' });
    expect(s.hintsLeft).toBe(0);
    expect(s.score).toBe(0);
  });

  it('lastPoints clears after a non-scoring action', () => {
    const s = run(fresh(), { type: 'guess', cell: SOL[0] }, { type: 'toggleX', cell: 2 });
    expect(s.lastPoints).toBeNull();
  });
});

describe('isAnimalMark', () => {
  it('counts found animals (and revealed ones kept in older saves)', () => {
    expect((['empty', 'x', 'red', 'found', 'revealed'] as const).map(isAnimalMark)).toEqual([false, false, false, true, true]);
  });

  it('a revealed animal from an older save is permanent', () => {
    const blank = fresh();
    const s0 = { ...blank, marks: blank.marks.map((m, i) => (i === SOL[0] ? ('revealed' as const) : m)) };
    const s = run(s0, { type: 'toggleX', cell: SOL[0] }, { type: 'guess', cell: SOL[0] }, { type: 'eraseAll' });
    expect(s.marks[SOL[0]]).toBe('revealed');
  });
});
