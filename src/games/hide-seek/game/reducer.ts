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
  | { type: 'markX'; cell: CellIndex }
  | { type: 'paintX'; cells: CellIndex[] }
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
 * A tap (X) on an animal is a wrong "no animal here": it costs a life, and the animal
 * pops out under a see-through red X so the board never hides what the player now knows.
 * Worth 0 points; it can still finish (win) the puzzle.
 */
function xOnAnimal(s: GameState, cell: CellIndex): GameState {
  const marks = s.marks.map((m, i) => (i === cell ? ('revealed' as const) : m));
  const lives = s.lives - 1;
  const won = countAnimals(marks) === s.puzzle.n;
  const bonus = won && lives > 0 ? completionBonus(s.puzzle.difficulty, lives) : 0;
  return {
    ...s,
    marks,
    lives,
    score: s.score + bonus,
    status: lives <= 0 ? 'lost' : won ? 'won' : 'playing',
    lastPoints: 0,
  };
}

/** A tap says "no animal here". It only ever marks an empty cell: once set, a cell stays set (undo/erase aside). */
function markX(s: GameState, cell: CellIndex): GameState {
  if (s.marks[cell] !== 'empty') return s;
  if (isSolutionCell(s.puzzle, cell)) return xOnAnimal(s, cell);
  return withMarks(s, s.marks.map((m, i) => (i === cell ? 'x' : m)));
}

/** A drag marks every empty cell it crosses, until it first runs onto an animal: that animal is revealed and the stroke stops. */
function paintX(s: GameState, cells: CellIndex[]): GameState {
  const hit = cells.findIndex((c) => s.marks[c] === 'empty' && isSolutionCell(s.puzzle, c));
  const painted = new Set(hit === -1 ? cells : cells.slice(0, hit));
  const next = withMarks(s, s.marks.map((m, i) => (painted.has(i) && m === 'empty' ? 'x' : m)));
  return hit === -1 ? next : xOnAnimal(next, cells[hit]);
}

function guess(s: GameState, cell: CellIndex): GameState {
  // Once a cell is set (X, red X or animal), it stays set.
  if (s.marks[cell] !== 'empty') return s;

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
    case 'markX':
      return markX(s, a.cell);
    case 'paintX':
      return paintX(s, a.cells);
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
