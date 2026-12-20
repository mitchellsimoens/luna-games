import { fireEvent, render, screen } from '@testing-library/react';
import { useCallback, useReducer } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FIXTURE_6 } from '../engine/testFixtures';
import type { Puzzle } from '../engine/types';
import { gameReducer, newGame, type CellMark, type GameAction } from '../game/reducer';
import { useBoardInput } from './useBoardInput';

const puzzle: Puzzle = { ...FIXTURE_6, seed: 1, difficulty: 'easy' };

let log: GameAction[] = [];
const marks = () => screen.getByTestId('marks').textContent!.split(',') as CellMark[];

/** clientX is the cell index, so tests can "touch" cells without layout. */
function Harness() {
  const [state, rawDispatch] = useReducer(gameReducer, undefined, () => newGame(puzzle, 0));
  const dispatch = useCallback((a: GameAction) => {
    log.push(a);
    rawDispatch(a);
  }, []);
  const { preview, ...handlers } = useBoardInput({
    getCellAt: (x) => (x >= 0 && x < 36 ? x : null),
    getMark: (c) => state.marks[c] ?? 'empty',
    dispatch,
  });
  return (
    <div data-testid="pad" {...handlers}>
      <span data-testid="marks">{state.marks.join(',')}</span>
      <span data-testid="preview">{preview ? `${preview.mode}:${[...preview.cells].join(',')}` : ''}</span>
      <span data-testid="lives">{state.lives}</span>
    </div>
  );
}

const down = (cell: number, pointerId = 1) =>
  fireEvent.pointerDown(screen.getByTestId('pad'), { clientX: cell, clientY: 0, pointerId });
const move = (cell: number, pointerId = 1) =>
  fireEvent.pointerMove(screen.getByTestId('pad'), { clientX: cell, clientY: 0, pointerId });
const up = (cell: number, pointerId = 1) =>
  fireEvent.pointerUp(screen.getByTestId('pad'), { clientX: cell, clientY: 0, pointerId });
const tap = (cell: number) => {
  down(cell);
  up(cell);
};

let now = 1000;
beforeEach(() => {
  log = [];
  now = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  render(<Harness />);
});
afterEach(() => vi.restoreAllMocks());

describe('useBoardInput', () => {
  it('tap dispatches toggleX immediately', () => {
    down(4);
    expect(log).toEqual([{ type: 'toggleX', cell: 4 }]);
    expect(marks()[4]).toBe('x');
  });

  it('drag over c1→c2→c3 leaves all three as x, and one undo clears them', () => {
    down(1);
    move(2);
    move(3);
    up(3);
    expect([1, 2, 3].map((c) => marks()[c])).toEqual(['x', 'x', 'x']);
    // replay the dispatched actions to inspect the undo stack
    const replay = log.reduce(gameReducer, newGame(puzzle, 0));
    expect(replay.undo).toHaveLength(1);
    expect(gameReducer(replay, { type: 'undo' }).marks.every((m) => m === 'empty')).toBe(true);
  });

  it('dragging across an already-x first cell removes the whole stroke', () => {
    tap(1);
    tap(2);
    now += 1000;
    down(1);
    move(2);
    up(2);
    expect(marks()[1]).toBe('empty');
    expect(marks()[2]).toBe('empty');
  });

  it('double-tap on an empty cell guesses and does not leave an x', () => {
    down(1); // solution cell (row 0, col 1)
    up(1);
    now += 100;
    down(1);
    expect(log.map((a) => a.type)).toEqual(['toggleX', 'undo', 'guess']);
    expect(marks()[1]).toBe('found');
  });

  it('double-tap on a wrong empty cell costs a life and shows red', () => {
    tap(0);
    now += 100;
    down(0);
    expect(marks()[0]).toBe('red');
    expect(screen.getByTestId('lives')).toHaveTextContent('4');
  });

  it('double-tap on a cell that was already x guesses and the x is gone', () => {
    tap(1);
    now += 1000;
    expect(marks()[1]).toBe('x');
    tap(1); // toggles off
    now += 100;
    down(1); // second tap: undo restores x, then guess
    expect(log.slice(-2).map((a) => a.type)).toEqual(['undo', 'guess']);
    expect(marks()[1]).toBe('found');
  });

  it('taps on c1 then c2 within 320ms are two toggles, no guess', () => {
    tap(1);
    now += 100;
    tap(2);
    expect(log.map((a) => a.type)).toEqual(['toggleX', 'toggleX']);
    expect([marks()[1], marks()[2]]).toEqual(['x', 'x']);
  });

  it('second tap after the window is another toggle, not a guess', () => {
    tap(1);
    now += 400;
    tap(1);
    expect(log.map((a) => a.type)).toEqual(['toggleX', 'toggleX']);
    expect(marks()[1]).toBe('empty');
  });

  it('a tap that turned into a drag is not part of a double-tap', () => {
    down(1);
    move(2);
    up(2);
    now += 100;
    down(1);
    expect(log.some((a) => a.type === 'guess')).toBe(false);
  });

  it('double-tap on an already-found cell never pops an unrelated undo step', () => {
    tap(1);
    now += 100;
    down(1); // found
    up(1);
    now += 1000;
    tap(2); // an x (undo step belongs to this)
    now += 100;
    down(1); // 1 is found: toggle is a no-op, so the 2nd tap must not undo
    expect(marks()[2]).toBe('x');
    expect(log.filter((a) => a.type === 'undo')).toHaveLength(1);
  });

  it('a second pointer down dispatches no mark actions and reverts the first touch', () => {
    down(4, 1);
    down(5, 2);
    move(6, 2);
    up(6, 2);
    up(4, 1);
    expect(log.filter((a) => a.type === 'paintX' || a.type === 'guess')).toHaveLength(0);
    expect(log.filter((a) => a.type === 'toggleX')).toHaveLength(1);
    expect(marks().every((m) => m === 'empty')).toBe(true);
  });

  it('exposes the in-progress stroke before pointerup and clears it after', () => {
    down(1);
    move(2);
    move(3);
    expect(screen.getByTestId('preview')).toHaveTextContent('add:1,2,3');
    up(3);
    expect(screen.getByTestId('preview')).toHaveTextContent('');
  });

  it('ignores non-primary mouse buttons', () => {
    fireEvent.pointerDown(screen.getByTestId('pad'), { clientX: 4, pointerId: 1, pointerType: 'mouse', button: 2 });
    expect(log).toEqual([]);
  });

  it('cancelling a drag drops the preview and the first touch is reverted', () => {
    down(1);
    move(2);
    fireEvent.pointerCancel(screen.getByTestId('pad'), { clientX: 2, pointerId: 1 });
    expect(screen.getByTestId('preview')).toHaveTextContent('');
    expect(marks().every((m) => m === 'empty')).toBe(true);
  });

  it('a lost pointer capture frees the pointer so the next touch is not treated as multi-touch', () => {
    down(1);
    fireEvent.lostPointerCapture(screen.getByTestId('pad'), { pointerId: 1 });
    now += 1000;
    down(5, 2);
    expect(log.filter((a) => a.type === 'toggleX')).toHaveLength(2);
  });
});
