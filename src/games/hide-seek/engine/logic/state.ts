import type { CellIndex } from '../types';

export type Mark = 'unknown' | 'x' | 'animal';
export type Tier = 'basic' | 'intermediate' | 'advanced';
export type TechniqueId =
  | 'placed-elimination'
  | 'single-candidate'
  | 'region-in-one-line'
  | 'line-in-one-region'
  | 'pigeonhole'
  | 'neighbor-wipeout'
  | 'contradiction';

export interface Unit {
  kind: 'row' | 'col' | 'region';
  index: number;
}

export interface Deduction {
  technique: TechniqueId;
  tier: Tier;
  eliminate: CellIndex[];
  place: CellIndex[];
  /** The units that justify the deduction (for hint highlighting). */
  because: Unit[];
  /** Set when a contradiction came from two animals touching (no single unit to blame). */
  reason?: 'touching';
}

export interface LogicBoard {
  n: number;
  regions: number[];
  marks: Mark[];
}

export const TIER_ORDER: readonly Tier[] = ['basic', 'intermediate', 'advanced'];

export interface UnitInfo {
  unit: Unit;
  cells: CellIndex[];
}

const unitCache = new WeakMap<number[], UnitInfo[]>();

/** Rows 0..n-1, then columns, then regions (cached per regions array). */
export function allUnits(b: LogicBoard): UnitInfo[] {
  const cached = unitCache.get(b.regions);
  if (cached) return cached;
  const { n, regions } = b;
  const rows: UnitInfo[] = [];
  const cols: UnitInfo[] = [];
  const regs: UnitInfo[] = [];
  for (let i = 0; i < n; i++) {
    rows.push({ unit: { kind: 'row', index: i }, cells: [] });
    cols.push({ unit: { kind: 'col', index: i }, cells: [] });
    regs.push({ unit: { kind: 'region', index: i }, cells: [] });
  }
  for (let cell = 0; cell < n * n; cell++) {
    rows[Math.floor(cell / n)].cells.push(cell);
    cols[cell % n].cells.push(cell);
    regs[regions[cell]].cells.push(cell);
  }
  const all = [...rows, ...cols, ...regs];
  unitCache.set(regions, all);
  return all;
}

export function applyDeduction(b: LogicBoard, d: Deduction): LogicBoard {
  const marks = b.marks.slice();
  for (const c of d.eliminate) if (marks[c] === 'unknown') marks[c] = 'x';
  for (const c of d.place) marks[c] = 'animal';
  return { n: b.n, regions: b.regions, marks };
}
