import type { CellIndex } from '../engine/types';
import { nextDeduction } from '../engine/logic/solver';
import { explainDeduction } from '../engine/logic/explain';
import type { LogicBoard, Mark, Unit } from '../engine/logic/state';
import type { CellMark, GameState } from '../game/reducer';

export interface Hint {
  kind: 'wrong-x' | 'eliminate' | 'place' | 'none';
  message: string;
  /** Cells to light up on the board (a wrong X, or the forced animal's cell). */
  cells: CellIndex[];
  /** Rows, columns and colors that justify the hint. */
  units: Unit[];
  /** Cells the Apply button would mark with X (empty unless kind is 'eliminate'). */
  eliminate: CellIndex[];
  /** The board's marks this hint was computed from; it goes stale when they change. */
  basedOn: CellMark[];
}

const LOGIC_MARK: Record<CellMark, Mark> = { empty: 'unknown', x: 'x', red: 'x', found: 'animal', revealed: 'animal' };

/** The solver's view of the player's board: X's (black or red) are eliminated, animals are placed. */
export function toLogicBoard(state: GameState): LogicBoard {
  const { n, regions } = state.puzzle;
  return { n, regions, marks: state.marks.map((m) => LOGIC_MARK[m]) };
}

function isAnimal({ puzzle: { n, solution } }: GameState, cell: CellIndex): boolean {
  return solution[Math.floor(cell / n)] === cell % n;
}

/** An X sitting on an animal: only possible in a save from before a tap on an animal revealed it. */
function wrongXCell(state: GameState): CellIndex {
  return state.marks.findIndex((m, i) => m === 'x' && isAnimal(state, i));
}

/** What to tell the player next: a wrong X first, otherwise the solver's next step. */
export function computeHint(state: GameState, regionName: (id: number) => string, animal: string): Hint {
  const basedOn = state.marks;
  const wrong = wrongXCell(state);
  if (wrong >= 0) {
    return { kind: 'wrong-x', message: `One of your X's is hiding a ${animal}!`, cells: [wrong], units: [], eliminate: [], basedOn };
  }
  const d = nextDeduction(toLogicBoard(state));
  if (!d) {
    return {
      kind: 'none',
      message: `I can't find a sure move right now. Try double-tapping where you think a ${animal} is!`,
      cells: [],
      units: [],
      eliminate: [],
      basedOn,
    };
  }
  const forced = d.place.length > 0;
  return {
    kind: forced ? 'place' : 'eliminate',
    message: explainDeduction(d, regionName, animal),
    cells: forced ? d.place : [],
    units: d.because,
    eliminate: forced ? [] : d.eliminate,
    basedOn,
  };
}
