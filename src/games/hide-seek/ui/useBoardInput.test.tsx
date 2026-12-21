import { act, fireEvent, render, screen, type RenderResult } from '@testing-library/react';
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
let view: RenderResult;
/** Let time pass for both the double-tap clock and the pending-X timer. */
const wait = (ms: number) => {
  now += ms;
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};
const types = () => log.map((a) => a.type);

beforeEach(() => {
  log = [];
  now = 1000;
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  view = render(<Harness />);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

// FIXTURE_6 hides an animal at cell 1 (row 0, col 1). Cells 0, 2, 3, 4, 5 are empty.
const ANIMAL = 1;

describe('useBoardInput', () => {
  it('a tap shows no X until the double-tap window has passed, then one toggleX', () => {
    tap(4);
    expect(log).toEqual([]);
    expect(marks()[4]).toBe('empty');
    wait(320);
    expect(log).toEqual([{ type: 'toggleX', cell: 4 }]);
    expect(marks()[4]).toBe('x');
  });

  it('a long press commits its X as soon as the finger lifts', () => {
    down(4);
    now += 500;
    up(4);
    expect(marks()[4]).toBe('x');
  });

  it('double-tap on an animal finds it and never shows an X first', () => {
    tap(ANIMAL);
    now += 100;
    down(ANIMAL);
    expect(types()).toEqual(['guess']);
    expect(marks()[ANIMAL]).toBe('found');
    wait(1000);
    expect(types()).toEqual(['guess']);
  });

  it('double-tap on an empty cell costs a life and shows red', () => {
    tap(0);
    now += 100;
    down(0);
    expect(types()).toEqual(['guess']);
    expect(marks()[0]).toBe('red');
    expect(screen.getByTestId('lives')).toHaveTextContent('4');
  });

  it('double-tap on a black X is a guess: red X when no animal is there', () => {
    tap(2);
    wait(400);
    tap(2);
    now += 100;
    down(2);
    expect(types()).toEqual(['toggleX', 'guess']);
    expect(marks()[2]).toBe('red');
    expect(screen.getByTestId('lives')).toHaveTextContent('4');
  });

  it('double-tap on a black X over an animal finds it', () => {
    tap(ANIMAL);
    wait(400);
    expect(marks()[ANIMAL]).toBe('x');
    tap(ANIMAL);
    now += 100;
    down(ANIMAL);
    expect(marks()[ANIMAL]).toBe('found');
  });

  it('tapping c2 then c3 quickly gives two X marks and no guess', () => {
    tap(2);
    now += 100;
    tap(3);
    expect(marks()[2]).toBe('x'); // the second touch commits the first right away
    wait(320);
    expect(types()).toEqual(['toggleX', 'toggleX']);
    expect([marks()[2], marks()[3]]).toEqual(['x', 'x']);
  });

  it('tapping an X again clears it', () => {
    tap(2);
    wait(400);
    tap(2);
    wait(400);
    expect(types()).toEqual(['toggleX', 'toggleX']);
    expect(marks()[2]).toBe('empty');
  });

  it('a single tap on an animal\'s tile is just a black X: no life lost', () => {
    tap(ANIMAL);
    wait(320);
    expect(marks()[ANIMAL]).toBe('x');
    expect(screen.getByTestId('lives')).toHaveTextContent('5');
  });

  it('a drag is one paintX on release, previewed live, and one undo clears it', () => {
    down(2);
    move(3);
    move(4);
    expect(screen.getByTestId('preview')).toHaveTextContent('add:2,3,4');
    expect(log).toEqual([]);
    up(4);
    expect(screen.getByTestId('preview')).toHaveTextContent('');
    expect(log).toEqual([{ type: 'paintX', cells: [2, 3, 4], mode: 'add' }]);
    const replay = log.reduce(gameReducer, newGame(puzzle, 0));
    expect(replay.undo).toHaveLength(1);
    expect(gameReducer(replay, { type: 'undo' }).marks.every((m) => m === 'empty')).toBe(true);
  });

  it('a drag that starts on an X erases the X\'s it crosses', () => {
    tap(2);
    now += 100;
    tap(3);
    wait(1000);
    down(2);
    move(3);
    move(4);
    expect(screen.getByTestId('preview')).toHaveTextContent('remove:2,3,4');
    up(4);
    expect([2, 3, 4].map((c) => marks()[c])).toEqual(['empty', 'empty', 'empty']);
  });

  it('a drag is never half of a double-tap', () => {
    down(2);
    move(3);
    up(3);
    now += 100;
    down(2);
    expect(types()).not.toContain('guess');
  });

  it('a second finger cancels everything: no marks from either finger', () => {
    down(4, 1);
    down(5, 2);
    move(0, 2);
    up(0, 2);
    up(4, 1);
    wait(1000);
    expect(log).toEqual([]);
    expect(marks().every((m) => m === 'empty')).toBe(true);
  });

  it('a pinch right after a tap keeps that tap\'s X but adds nothing of its own', () => {
    tap(4);
    down(5, 1); // a new touch elsewhere commits the earlier tap
    down(0, 2);
    up(0, 2);
    up(5, 1);
    wait(1000);
    expect(log).toEqual([{ type: 'toggleX', cell: 4 }]);
  });

  it('ignores non-primary mouse buttons', () => {
    fireEvent.pointerDown(screen.getByTestId('pad'), { clientX: 4, pointerId: 1, pointerType: 'mouse', button: 2 });
    expect(log).toEqual([]);
  });

  it('cancelling a drag drops the preview and marks nothing', () => {
    down(2);
    move(3);
    fireEvent.pointerCancel(screen.getByTestId('pad'), { clientX: 3, pointerId: 1 });
    wait(1000);
    expect(screen.getByTestId('preview')).toHaveTextContent('');
    expect(log).toEqual([]);
  });

  it('a lost pointer capture frees the pointer so the next touch is not treated as multi-touch', () => {
    down(2);
    fireEvent.lostPointerCapture(screen.getByTestId('pad'), { pointerId: 1 });
    now += 1000;
    down(5, 2);
    up(5, 2);
    wait(400);
    expect(log).toEqual([{ type: 'toggleX', cell: 5 }]);
  });

  it('unmounting with a tap still waiting dispatches nothing later', () => {
    tap(4);
    view.unmount();
    vi.advanceTimersByTime(1000);
    expect(log).toEqual([]);
  });
});
