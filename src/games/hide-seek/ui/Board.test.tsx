import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FIXTURE_6 } from '../engine/testFixtures';
import { gameReducer, newGame } from '../game/reducer';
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
