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

describe('X marking', () => {
  it('marks X, and tapping the X again leaves it (only undo/erase clear marks)', () => {
    const on = run(fresh(), { type: 'markX', cell: 0 });
    expect(on.marks[0]).toBe('x');
    const again = run(on, { type: 'markX', cell: 0 });
    expect(again.marks[0]).toBe('x');
    expect(again.undo).toHaveLength(1);
  });

  it('a double-tap on a black X does nothing (the X is already known to be right)', () => {
    const s = run(fresh(), { type: 'markX', cell: 0 }, { type: 'guess', cell: 0 });
    expect(s.marks[0]).toBe('x');
    expect(s.lives).toBe(5);
  });

  it('markX is a no-op on found and red cells', () => {
    const s = run(fresh(), { type: 'guess', cell: SOL[0] }, { type: 'guess', cell: 0 });
    expect(s.marks[SOL[0]]).toBe('found');
    expect(s.marks[0]).toBe('red');
    const after = run(s, { type: 'markX', cell: SOL[0] }, { type: 'markX', cell: 0 });
    expect(after.marks).toEqual(s.marks);
  });

  it('paintX skips found/red and undo reverts the whole paint in one step', () => {
    const s = run(fresh(), { type: 'guess', cell: SOL[0] }, { type: 'guess', cell: 0 });
    const painted = run(s, { type: 'paintX', cells: [SOL[0], 0, 2, 3, 4] });
    expect(painted.marks[SOL[0]]).toBe('found');
    expect(painted.marks[0]).toBe('red');
    expect([2, 3, 4].map((i) => painted.marks[i])).toEqual(['x', 'x', 'x']);
    const undone = run(painted, { type: 'undo' });
    expect([2, 3, 4].map((i) => undone.marks[i])).toEqual(['empty', 'empty', 'empty']);
  });

  it('a drag over existing X\'s keeps them and marks the rest', () => {
    const s = run(fresh(), { type: 'paintX', cells: [2] }, { type: 'paintX', cells: [2, 3] });
    expect([s.marks[2], s.marks[3]]).toEqual(['x', 'x']);
  });

  it('paintX that changes nothing does not push undo', () => {
    const s = run(fresh(), { type: 'paintX', cells: [2] });
    expect(run(s, { type: 'paintX', cells: [2] }).undo).toHaveLength(1);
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
    const s = run(fresh(), { type: 'paintX', cells: others }, { type: 'guess', cell: SOL[0] });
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
      { type: 'markX', cell: 5 },
      { type: 'paintX', cells: [5] },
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
    const s = run(fresh(), { type: 'markX', cell: 2 }, { type: 'guess', cell: SOL[0] }, { type: 'guess', cell: 0 });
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
    const s = run(fresh(), { type: 'paintX', cells: [2, 3] }, { type: 'guess', cell: SOL[0] }, { type: 'guess', cell: 0 });
    const erased = run(s, { type: 'eraseAll' });
    expect([erased.marks[2], erased.marks[3]]).toEqual(['empty', 'empty']);
    expect(erased.marks[SOL[0]]).toBe('found');
    expect(erased.marks[0]).toBe('red');
    const back = run(erased, { type: 'undo' });
    expect([back.marks[2], back.marks[3]]).toEqual(['x', 'x']);
  });

  it('caps the undo stack at 100', () => {
    let s = fresh();
    for (let i = 0; i < 75; i++) s = run(s, { type: 'markX', cell: 0 }, { type: 'eraseAll' });
    expect(s.undo).toHaveLength(100);
  });

  it('useHint decrements to a floor of 0 and leaves score alone', () => {
    const p: Puzzle = { ...base, difficulty: 'hard' };
    const s = run(fresh(p), { type: 'useHint' }, { type: 'useHint' });
    expect(s.hintsLeft).toBe(0);
    expect(s.score).toBe(0);
  });

  it('lastPoints clears after a non-scoring action', () => {
    const s = run(fresh(), { type: 'guess', cell: SOL[0] }, { type: 'markX', cell: 2 });
    expect(s.lastPoints).toBeNull();
  });
});

describe('a single tap (X) on an animal is a wrong "no animal here" guess', () => {
  it('costs a life, then the animal shows under a see-through red X ("revealed") for 0 points', () => {
    const s = run(fresh(), { type: 'markX', cell: SOL[0] });
    expect(s.marks[SOL[0]]).toBe('revealed');
    expect(s.lives).toBe(4);
    expect(s.score).toBe(0);
    expect(s.lastPoints).toBe(0);
    expect(s.status).toBe('playing');
  });

  it('a revealed animal is settled: taps, double-taps, undo and erase leave it', () => {
    const s = run(
      fresh(),
      { type: 'markX', cell: 0 },
      { type: 'markX', cell: SOL[0] },
      { type: 'guess', cell: SOL[0] },
      { type: 'markX', cell: SOL[0] },
      { type: 'undo' },
      { type: 'eraseAll' },
    );
    expect(s.marks[SOL[0]]).toBe('revealed');
    expect(s.lives).toBe(4);
  });

  it('revealing the last animal this way still wins', () => {
    const s = run(fresh(), ...SOL.slice(0, 5).map((cell) => ({ type: 'guess' as const, cell })), { type: 'markX', cell: SOL[5] });
    expect(s.status).toBe('won');
  });

  it('isAnimalMark counts found and revealed animals', () => {
    expect((['empty', 'x', 'red', 'found', 'revealed'] as const).map(isAnimalMark)).toEqual([false, false, false, true, true]);
  });

  it('tapping an X again never costs a life', () => {
    const s = run(fresh(), { type: 'markX', cell: 0 }, { type: 'markX', cell: 0 });
    expect(s.lives).toBe(5);
  });

  it('a drag stops at the first animal: earlier cells get X, the animal is revealed, later ones nothing', () => {
    const s = run(fresh(), { type: 'paintX', cells: [0, SOL[0], 2, 3] });
    expect(s.marks.slice(0, 4)).toEqual(['x', 'revealed', 'empty', 'empty']);
    expect(s.lives).toBe(4);
  });

  it('a drag over two animals still costs only one life', () => {
    const s = run(fresh(), { type: 'paintX', cells: [SOL[0], SOL[1]] });
    expect(s.lives).toBe(4);
    expect(s.marks[SOL[1]]).toBe('empty');
  });

  it('the last life lost this way loses the puzzle', () => {
    const p: Puzzle = { ...base, difficulty: 'expert' }; // 2 lives
    const s = run(fresh(p), { type: 'markX', cell: SOL[0] }, { type: 'markX', cell: SOL[1] });
    expect(s.status).toBe('lost');
  });
});
