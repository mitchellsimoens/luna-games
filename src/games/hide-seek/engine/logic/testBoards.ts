import type { LogicBoard, Mark } from './state';

const MARKS: Record<string, Mark> = { '.': 'unknown', x: 'x', A: 'animal' };

/** Build a board from letter-region rows ('A' = region 0, …) and mark rows ('.', 'x', 'A'). */
export function boardFrom(regionRows: string[], markRows: string[]): LogicBoard {
  const n = regionRows.length;
  return {
    n,
    regions: regionRows.join('').split('').map((ch) => ch.charCodeAt(0) - 65),
    marks: markRows.join('').split('').map((ch) => MARKS[ch]),
  };
}

export const R6 = ['AAACCC', 'AACCEE', 'ADDCEE', 'FDDDEE', 'FFDDBE', 'FFBBBB'];
export const BLANK6 = ['......', '......', '......', '......', '......', '......'];
