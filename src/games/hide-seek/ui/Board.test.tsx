import { act, fireEvent, render, screen } from '@testing-library/react';

import { useReducer } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FIXTURE_6 } from '../engine/testFixtures';
import { gameReducer, newGame, type GameState } from '../game/reducer';
import { Board } from './Board';

const puzzle = { ...FIXTURE_6, seed: 1, difficulty: 'easy' as const };

describe('Board', () => {
  it('renders n*n cells with data-mark and descriptive aria-labels', () => {
    const state = newGame(puzzle, 0);
    render(<Board state={state} dispatch={vi.fn()} animal="🐱" regionName={(id) => ['purple', 'a', 'b', 'c', 'd', 'e'][id]} />);
    expect(document.querySelectorAll('[data-mark]')).toHaveLength(36);
    // row 2, col 1 (1-based) → index 6 → region 'A' = 0
    expect(screen.getByLabelText('Row 2, column 1, purple, empty')).toHaveAttribute('data-mark', 'empty');
  });

  it('describes every mark in aria', () => {
    let s = newGame(puzzle, 0);
    s = gameReducer(s, { type: 'toggleX', cell: 0 });
    s = gameReducer(s, { type: 'guess', cell: 1 }); // correct
    s = gameReducer(s, { type: 'guess', cell: 2 }); // wrong
    render(<Board state={s} dispatch={vi.fn()} animal="🐱" />);
    expect(screen.getByLabelText('Row 1, column 1, Color 1, marked no')).toHaveAttribute('data-mark', 'x');
    expect(screen.getByLabelText('Row 1, column 2, Color 1, animal found')).toHaveAttribute('data-mark', 'found');
    expect(screen.getByLabelText('Row 1, column 3, Color 1, wrong guess')).toHaveAttribute('data-mark', 'red');
  });

  it('shows the animal emoji only on found cells', () => {
    let s = newGame(puzzle, 0);
    s = gameReducer(s, { type: 'guess', cell: 1 });
    render(<Board state={s} dispatch={vi.fn()} animal="🐱" />);
    expect(screen.getAllByText('🐱')).toHaveLength(1);
  });

  it('marks highlighted cells and units', () => {
    const state = newGame(puzzle, 0);
    render(
      <Board state={state} dispatch={vi.fn()} animal="🐱" highlight={{ cells: [35], units: [{ kind: 'row', index: 0 }] }} />,
    );
    const hl = document.querySelectorAll('[data-highlight="true"]');
    expect(hl).toHaveLength(7); // 6 in row 0 + cell 35
  });
});

function Live({ initial = newGame(puzzle, 0) }: { initial?: GameState }) {
  const [state, dispatch] = useReducer(gameReducer, initial);
  return <Board state={state} dispatch={dispatch} animal="🐱" />;
}

const cellEl = (i: number) => document.querySelector<HTMLElement>(`[data-cell="${i}"]`)!;
const mark = (i: number) => cellEl(i).dataset.mark;
const viewport = () => document.querySelector<HTMLElement>('.board-viewport')!;

describe('Board input integration', () => {
  let now = 1000;
  beforeEach(() => {
    now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    // jsdom has no layout: the "finger" x coordinate names the cell under it.
    document.elementFromPoint = (x: number) => document.querySelector(`[data-cell="${x}"]`);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    // @ts-expect-error remove the stub
    delete document.elementFromPoint;
  });

  const down = (x: number, pointerId = 1) => fireEvent.pointerDown(viewport(), { clientX: x, clientY: 0, pointerId });
  const move = (x: number, pointerId = 1) => fireEvent.pointerMove(viewport(), { clientX: x, clientY: 0, pointerId });
  const up = (x: number, pointerId = 1) => fireEvent.pointerUp(viewport(), { clientX: x, clientY: 0, pointerId });

  it('tap marks a cell once the double-tap window has passed', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    render(<Live />);
    down(3);
    up(3);
    expect(mark(3)).toBe('empty'); // might still become a double-tap
    now += 320;
    act(() => {
      vi.advanceTimersByTime(320);
    });
    expect(mark(3)).toBe('x');
    vi.useRealTimers();
  });

  it('drag shows x live on every passed cell before release, and keeps them after', () => {
    render(<Live />);
    down(6);
    move(7);
    move(8);
    expect([6, 7, 8].map(mark)).toEqual(['x', 'x', 'x']); // mid-drag, no pointerup yet
    expect(mark(9)).toBe('empty');
    up(8);
    expect([6, 7, 8].map(mark)).toEqual(['x', 'x', 'x']);
  });

  it('a drag that starts on an X clears the X\'s it crosses, live', () => {
    render(<Live />);
    down(6);
    now += 400;
    up(6);
    now += 1000;
    down(7);
    now += 400;
    up(7);
    now += 1000;
    down(6);
    move(7);
    expect([6, 7].map(mark)).toEqual(['empty', 'empty']);
    up(7);
    expect([6, 7].map(mark)).toEqual(['empty', 'empty']);
  });

  it('live drag preview skips found and red cells', () => {
    let s = newGame(puzzle, 0);
    s = gameReducer(s, { type: 'guess', cell: 1 }); // found
    s = gameReducer(s, { type: 'guess', cell: 2 }); // red
    render(<Live initial={s} />);
    down(0);
    move(1);
    move(2);
    expect([0, 1, 2].map(mark)).toEqual(['x', 'found', 'red']);
  });

  it('double-tap guesses', () => {
    render(<Live />);
    down(1);
    up(1);
    now += 100;
    down(1);
    expect(mark(1)).toBe('found');
  });

  it('two quick taps on different cells are two marks, not a guess', () => {
    render(<Live />);
    down(0);
    up(0);
    now += 100;
    down(2);
    now += 400; // held past the window: commits on release
    up(2);
    expect([mark(0), mark(2)]).toEqual(['x', 'x']);
  });
});

describe('Board zoom gate', () => {
  const big = { n: 10, regions: Array.from({ length: 100 }, (_, i) => i % 10), solution: [0, 2, 4, 6, 8, 1, 3, 5, 7, 9], seed: 1, difficulty: 'hard' as const };
  const setWidth = (w: number) => Object.defineProperty(window, 'innerWidth', { configurable: true, value: w });
  const original = window.innerWidth;
  afterEach(() => setWidth(original));

  it('is on for n=10 at 599px', () => {
    setWidth(599);
    render(<Board state={newGame(big, 0)} dispatch={vi.fn()} animal="🐱" />);
    expect(viewport()).toHaveAttribute('data-zoom-enabled', 'true');
  });

  it('is off for n=10 at 600px', () => {
    setWidth(600);
    render(<Board state={newGame(big, 0)} dispatch={vi.fn()} animal="🐱" />);
    expect(viewport()).toHaveAttribute('data-zoom-enabled', 'false');
  });

  it('is off for n=6 at 599px', () => {
    setWidth(599);
    render(<Board state={newGame(puzzle, 0)} dispatch={vi.fn()} animal="🐱" />);
    expect(viewport()).toHaveAttribute('data-zoom-enabled', 'false');
  });

  it('a two-finger pinch zooms only when enabled', () => {
    setWidth(599);
    render(<Board state={newGame(big, 0)} dispatch={vi.fn()} animal="🐱" />);
    fireEvent.pointerDown(viewport(), { clientX: 100, clientY: 100, pointerId: 1 });
    fireEvent.pointerDown(viewport(), { clientX: 140, clientY: 100, pointerId: 2 });
    fireEvent.pointerMove(viewport(), { clientX: 220, clientY: 100, pointerId: 2 });
    expect(document.querySelector('.board')).toHaveAttribute('data-zoomed', 'true');
  });
});
