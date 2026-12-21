import type { CellIndex, Puzzle } from '../engine/types';
import { DIFFICULTY, UNDO_LIMIT } from './config';
import { completionBonus, isWorkedOut } from './scoring';
import { isAnimalMark, type CellMark } from './marks';

export { isAnimalMark, type CellMark };

const countAnimals = (marks: CellMark[]): number => marks.filter(isAnimalMark).length;

export interface GameState {
  puzzle: Puzzle;
  marks: CellMark[];
  lives: number;
  hintsLeft: number;
  score: number;
  status: 'playing' | 'won' | 'lost';
  undo: CellMark[][];
  lastPoints: number | null;
  startedAt: number;
}

export type GameAction =
  | { type: 'toggleX'; cell: CellIndex }
  | { type: 'paintX'; cells: CellIndex[]; mode: 'add' | 'remove' }
  | { type: 'guess'; cell: CellIndex }
  | { type: 'undo' }
  | { type: 'eraseAll' }
  | { type: 'useHint' };

export function newGame(puzzle: Puzzle, now: number): GameState {
  const cfg = DIFFICULTY[puzzle.difficulty];
  return {
    puzzle,
    marks: Array.from({ length: puzzle.n * puzzle.n }, () => 'empty' as const),
    lives: cfg.lives,
    hintsLeft: cfg.hints,
    score: 0,
    status: 'playing',
    undo: [],
    lastPoints: null,
    startedAt: now,
  };
}

const pushUndo = (undo: CellMark[][], snapshot: CellMark[]): CellMark[][] =>
  [...undo, snapshot].slice(-UNDO_LIMIT);

/** Apply an X-only change as a single undoable step; no-op if nothing changed. */
function withMarks(s: GameState, marks: CellMark[]): GameState {
  const changed = marks.some((m, i) => m !== s.marks[i]);
  if (!changed) return s;
  return { ...s, marks, undo: pushUndo(s.undo, s.marks), lastPoints: null };
}

function isSolutionCell(puzzle: Puzzle, cell: CellIndex): boolean {
  const row = Math.floor(cell / puzzle.n);
  return puzzle.solution[row] === cell % puzzle.n;
}

/**
 * A tap is the player's own note ("no animal here"), so it never costs a life, even on an animal's tile.
 * It toggles: tapping a black X clears it. Red X's and animals are permanent.
 */
function toggleX(s: GameState, cell: CellIndex): GameState {
  const cur = s.marks[cell];
  if (cur !== 'empty' && cur !== 'x') return s;
  return withMarks(s, s.marks.map((m, i) => (i === cell ? (cur === 'x' ? 'empty' : 'x') : m)));
}

/** A drag adds X's to the empty tiles it crosses, or (starting on an X) clears the X's it crosses. */
function paintX(s: GameState, cells: CellIndex[], mode: 'add' | 'remove'): GameState {
  const targets = new Set(cells);
  const from = mode === 'add' ? 'empty' : 'x';
  const to = mode === 'add' ? 'x' : 'empty';
  return withMarks(s, s.marks.map((m, i) => (targets.has(i) && m === from ? to : m)));
}

function guess(s: GameState, cell: CellIndex): GameState {
  // A guess works on an empty tile or a black X; red X's and animals are permanent.
  const cur = s.marks[cell];
  if (cur !== 'empty' && cur !== 'x') return s;

  if (!isSolutionCell(s.puzzle, cell)) {
    const lives = s.lives - 1;
    return {
      ...s,
      marks: s.marks.map((m, i) => (i === cell ? 'red' : m)),
      lives,
      status: lives <= 0 ? 'lost' : 'playing',
      lastPoints: null,
    };
  }

  const cfg = DIFFICULTY[s.puzzle.difficulty];
  const points = isWorkedOut(s.puzzle, s.marks, cell) ? cfg.worked : cfg.guessed;
  const marks = s.marks.map((m, i) => (i === cell ? 'found' : m));
  const won = countAnimals(marks) === s.puzzle.n;
  const bonus = won ? completionBonus(s.puzzle.difficulty, s.lives) : 0;
  return {
    ...s,
    marks,
    score: s.score + points + bonus,
    status: won ? 'won' : 'playing',
    lastPoints: points,
  };
}

/** Restore X marks from the last snapshot but never revert guesses. */
function undo(s: GameState): GameState {
  const snapshot = s.undo[s.undo.length - 1];
  if (!snapshot) return s;
  const marks = s.marks.map((m, i) => (isAnimalMark(m) || m === 'red' ? m : snapshot[i] === 'x' ? 'x' : 'empty'));
  return { ...s, marks, undo: s.undo.slice(0, -1), lastPoints: null };
}

function eraseAll(s: GameState): GameState {
  return withMarks(s, s.marks.map((m) => (m === 'x' ? 'empty' : m)));
}

function spendHint(s: GameState): GameState {
  return { ...s, hintsLeft: Math.max(0, s.hintsLeft - 1), lastPoints: null };
}

export function gameReducer(s: GameState, a: GameAction): GameState {
  if (s.status !== 'playing') return s;
  switch (a.type) {
    case 'toggleX':
      return toggleX(s, a.cell);
    case 'paintX':
      return paintX(s, a.cells, a.mode);
    case 'guess':
      return guess(s, a.cell);
    case 'undo':
      return undo(s);
    case 'eraseAll':
      return eraseAll(s);
    case 'useHint':
      return spendHint(s);
  }
}
