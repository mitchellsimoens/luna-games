import { colOf, idx, neighbors8, rowOf } from '../engine/grid';
import type { CellIndex, Difficulty, Puzzle } from '../engine/types';
import { DIFFICULTY } from './config';
import { isAnimalMark, type CellMark } from './marks';

function isEliminatedByFound(puzzle: Puzzle, marks: CellMark[], cell: CellIndex): boolean {
  const { n, regions } = puzzle;
  const r = rowOf(n, cell);
  const c = colOf(n, cell);
  const touching = new Set(neighbors8(n, cell));
  return marks.some(
    (m, i) =>
      isAnimalMark(m) &&
      (i === cell ||
        rowOf(n, i) === r ||
        colOf(n, i) === c ||
        regions[i] === regions[cell] ||
        touching.has(i)),
  );
}

function isRuledOut(puzzle: Puzzle, marks: CellMark[], cell: CellIndex): boolean {
  const m = marks[cell];
  return m === 'x' || m === 'red' || isEliminatedByFound(puzzle, marks, cell);
}

/**
 * True when every other cell in the cell's row, column or region is already
 * ruled out, i.e. the animal's spot could be deduced without guessing.
 */
export function isWorkedOut(puzzle: Puzzle, marks: CellMark[], cell: CellIndex): boolean {
  const { n, regions } = puzzle;
  const r = rowOf(n, cell);
  const c = colOf(n, cell);
  const units: CellIndex[][] = [
    Array.from({ length: n }, (_, k) => idx(n, r, k)),
    Array.from({ length: n }, (_, k) => idx(n, k, c)),
    regions.flatMap((reg, i) => (reg === regions[cell] ? [i] : [])),
  ];
  return units.some((unit) =>
    unit.every((i) => i === cell || isRuledOut(puzzle, marks, i)),
  );
}

export function completionBonus(d: Difficulty, livesLeft: number): number {
  return (50 * livesLeft * DIFFICULTY[d].worked) / 100;
}
