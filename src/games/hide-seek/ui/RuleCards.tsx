import { plural } from '../engine/logic/explain';
import './rules.css';

/**
 * The three puzzle rules as tiny 3×3 pictures with a short line each. Used as the
 * always-visible strip above the board and again inside "How to play".
 */

/** 'a' = the animal, 'x' = ruled out, '.' = still open. `tint` marks squares of one color. */
interface MiniBoard {
  cells: string; // 9 chars, row by row
  tint?: string; // 9 chars: '1' = the shared color, '.' = another color
}

export interface Rule {
  id: 'color' | 'line' | 'touch';
  short(animal: string): string;
  long(animal: string): string;
  board: MiniBoard;
}

export const RULES: readonly Rule[] = [
  {
    id: 'color',
    short: (a) => `1 ${a} per color`,
    long: (a) => `Every color hides exactly one ${a}.`,
    board: { cells: 'xx.xa.x..', tint: '11.11.1..' },
  },
  {
    id: 'line',
    short: (a) => `1 ${a} per row & column`,
    long: (a) => `Every row and every column has exactly one ${a}.`,
    board: { cells: 'xax.x..x.' },
  },
  {
    id: 'touch',
    short: (a) => `${cap(plural(a))} never touch`,
    long: (a) => `Two ${plural(a)} never touch, not even at the corners.`,
    board: { cells: 'xxxxaxxxx' },
  },
];

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function RuleDiagram({ board, emoji }: { board: MiniBoard; emoji: string }) {
  return (
    <span className="rule-mini" aria-hidden="true">
      {[...board.cells].map((c, i) => (
        <span key={i} className="rule-mini-cell" data-tint={board.tint?.[i] === '1' || undefined}>
          {c === 'a' ? emoji : c === 'x' ? '✕' : ''}
        </span>
      ))}
    </span>
  );
}

export interface RulesStripProps {
  animal: string;
  emoji: string;
}

/** The quick-rules strip shown above the board. */
export function RulesStrip({ animal, emoji }: RulesStripProps) {
  return (
    <ul className="rules-strip" aria-label="Rules">
      {RULES.map((r) => (
        <li key={r.id} className="rule-card">
          <RuleDiagram board={r.board} emoji={emoji} />
          <span className="rule-text">{r.short(animal)}</span>
        </li>
      ))}
    </ul>
  );
}
