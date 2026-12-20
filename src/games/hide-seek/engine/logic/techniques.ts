import { neighbors8 } from '../grid';
import type { CellIndex } from '../types';
import {
  allUnits,
  applyDeduction,
  type Deduction,
  type LogicBoard,
  type TechniqueId,
  type Tier,
  type Unit,
} from './state';

interface Technique {
  id: TechniqueId;
  tier: Tier;
  find(b: LogicBoard): Deduction | null;
}

const unknownIn = (b: LogicBoard, cells: readonly CellIndex[]): CellIndex[] =>
  cells.filter((c) => b.marks[c] === 'unknown');
const hasAnimal = (b: LogicBoard, cells: readonly CellIndex[]): boolean =>
  cells.some((c) => b.marks[c] === 'animal');
const sortedUnique = (cells: CellIndex[]): CellIndex[] => [...new Set(cells)].sort((a, b) => a - b);
const popcount = (m: number): number => {
  let c = 0;
  for (let x = m; x; x &= x - 1) c++;
  return c;
};
const bitsOf = (m: number): number[] => {
  const out: number[] = [];
  for (let i = 0; m >> i; i++) if ((m >> i) & 1) out.push(i);
  return out;
};

function deduction(
  technique: TechniqueId,
  tier: Tier,
  eliminate: CellIndex[],
  place: CellIndex[],
  because: Unit[],
): Deduction {
  return { technique, tier, eliminate: sortedUnique(eliminate), place, because };
}

const unitsOf = (b: LogicBoard, cell: CellIndex): Unit[] => [
  { kind: 'row', index: Math.floor(cell / b.n) },
  { kind: 'col', index: cell % b.n },
  { kind: 'region', index: b.regions[cell] },
];

const placedElimination: Technique = {
  id: 'placed-elimination',
  tier: 'basic',
  find(b) {
    const units = allUnits(b);
    const { n } = b;
    for (let cell = 0; cell < b.marks.length; cell++) {
      if (b.marks[cell] !== 'animal') continue;
      const [row, col, region] = unitsOf(b, cell);
      const targets = [
        ...units[row.index].cells,
        ...units[n + col.index].cells,
        ...units[2 * n + region.index].cells,
        ...neighbors8(n, cell),
      ];
      const eliminate = unknownIn(b, targets);
      if (eliminate.length > 0) return deduction(this.id, this.tier, eliminate, [], [row, col, region]);
    }
    return null;
  },
};

const singleCandidate: Technique = {
  id: 'single-candidate',
  tier: 'basic',
  find(b) {
    for (const { unit, cells } of allUnits(b)) {
      if (hasAnimal(b, cells)) continue;
      const cands = unknownIn(b, cells);
      if (cands.length === 1) return deduction(this.id, this.tier, [], cands, [unit]);
    }
    return null;
  },
};

const regionInOneLine: Technique = {
  id: 'region-in-one-line',
  tier: 'basic',
  find(b) {
    const units = allUnits(b);
    const { n } = b;
    for (let r = 0; r < n; r++) {
      const { unit, cells } = units[2 * n + r];
      if (hasAnimal(b, cells)) continue;
      const cands = unknownIn(b, cells);
      if (cands.length === 0) continue;
      for (const [offset, kind, lineOf] of [
        [0, 'row', (c: CellIndex) => Math.floor(c / n)],
        [n, 'col', (c: CellIndex) => c % n],
      ] as const) {
        const line = lineOf(cands[0]);
        if (!cands.every((c) => lineOf(c) === line)) continue;
        const eliminate = unknownIn(b, units[offset + line].cells).filter((c) => b.regions[c] !== r);
        if (eliminate.length > 0) {
          return deduction(this.id, this.tier, eliminate, [], [unit, { kind, index: line }]);
        }
      }
    }
    return null;
  },
};

const lineInOneRegion: Technique = {
  id: 'line-in-one-region',
  tier: 'basic',
  find(b) {
    const units = allUnits(b);
    const { n } = b;
    for (let u = 0; u < 2 * n; u++) {
      const { unit, cells } = units[u];
      if (hasAnimal(b, cells)) continue;
      const cands = unknownIn(b, cells);
      if (cands.length === 0) continue;
      const region = b.regions[cands[0]];
      if (!cands.every((c) => b.regions[c] === region)) continue;
      const inLine = new Set(cells);
      const eliminate = unknownIn(b, units[2 * n + region].cells).filter((c) => !inLine.has(c));
      if (eliminate.length > 0) {
        return deduction(this.id, this.tier, eliminate, [], [unit, { kind: 'region', index: region }]);
      }
    }
    return null;
  },
};

/** K regions whose candidates sit in exactly K lines, or K lines whose candidates sit in exactly K regions. */
const pigeonhole: Technique = {
  id: 'pigeonhole',
  tier: 'intermediate',
  find(b) {
    const units = allUnits(b);
    const { n } = b;
    const open = (from: number): number[] =>
      Array.from({ length: n }, (_, i) => from + i).filter((u) => !hasAnimal(b, units[u].cells));
    const maskOf = (u: number, other: (c: CellIndex) => number): number =>
      unknownIn(b, units[u].cells).reduce((m, c) => m | (1 << other(c)), 0);
    const rowOf = (c: CellIndex) => Math.floor(c / n);
    const colOf = (c: CellIndex) => c % n;
    const regionOf = (c: CellIndex) => b.regions[c];

    const regionIds = open(2 * n);
    const scanSubsets = (
      members: number[],
      masks: number[],
      k: number,
      visit: (subset: number[], union: number) => Deduction | null,
    ): Deduction | null => {
      for (let sel = 1; sel < 1 << members.length; sel++) {
        if (popcount(sel) !== k) continue;
        const subset = bitsOf(sel);
        const union = subset.reduce((m, i) => m | masks[i], 0);
        if (popcount(union) !== k) continue;
        const found = visit(subset, union);
        if (found) return found;
      }
      return null;
    };

    for (let k = 2; k < n; k++) {
      // regions -> lines
      for (const [offset, kind, lineOf] of [
        [0, 'row', rowOf],
        [n, 'col', colOf],
      ] as const) {
        const masks = regionIds.map((u) => maskOf(u, lineOf));
        const hit = scanSubsets(regionIds, masks, k, (subset, union) => {
          const regs = new Set(subset.map((i) => regionIds[i] - 2 * n));
          const lines = bitsOf(union);
          const eliminate = lines.flatMap((l) =>
            unknownIn(b, units[offset + l].cells).filter((c) => !regs.has(b.regions[c])),
          );
          if (eliminate.length === 0) return null;
          const because: Unit[] = [
            ...[...regs].sort((x, y) => x - y).map((index) => ({ kind: 'region' as const, index })),
            ...lines.map((index) => ({ kind, index })),
          ];
          return deduction(this.id, this.tier, eliminate, [], because);
        });
        if (hit) return hit;
      }
      // lines -> regions
      for (const [offset] of [[0], [n]] as const) {
        const lineIds = open(offset);
        const masks = lineIds.map((u) => maskOf(u, regionOf));
        const hit = scanSubsets(lineIds, masks, k, (subset, union) => {
          const lines = new Set(subset.map((i) => lineIds[i]));
          const regs = bitsOf(union);
          const eliminate = regs.flatMap((r) =>
            unknownIn(b, units[2 * n + r].cells).filter((c) => !lines.has(offset + (offset === 0 ? rowOf(c) : colOf(c)))),
          );
          if (eliminate.length === 0) return null;
          const because: Unit[] = [
            ...[...lines].sort((x, y) => x - y).map((u) => units[u].unit),
            ...regs.map((index) => ({ kind: 'region' as const, index })),
          ];
          return deduction(this.id, this.tier, eliminate, [], because);
        });
        if (hit) return hit;
      }
    }
    return null;
  },
};

const neighborWipeout: Technique = {
  id: 'neighbor-wipeout',
  tier: 'intermediate',
  find(b) {
    const units = allUnits(b);
    const { n } = b;
    const open = units.filter((u) => !hasAnimal(b, u.cells));
    for (let cell = 0; cell < b.marks.length; cell++) {
      if (b.marks[cell] !== 'unknown') continue;
      const mine = unitsOf(b, cell);
      const removed = new Set<CellIndex>([
        ...units[mine[0].index].cells,
        ...units[n + mine[1].index].cells,
        ...units[2 * n + mine[2].index].cells,
        ...neighbors8(n, cell),
        cell,
      ]);
      for (const { unit, cells } of open) {
        if (mine.some((m) => m.kind === unit.kind && m.index === unit.index)) continue;
        const cands = unknownIn(b, cells);
        if (cands.length > 0 && cands.every((c) => removed.has(c))) {
          return deduction(this.id, this.tier, [cell], [], [unit]);
        }
      }
    }
    return null;
  },
};

type Conflict = { kind: 'unit'; unit: Unit } | { kind: 'touching' };

/** The first problem that makes the board impossible, or null. */
export function findConflict(b: LogicBoard): Conflict | null {
  for (const { unit, cells } of allUnits(b)) {
    const animals = cells.filter((c) => b.marks[c] === 'animal').length;
    if (animals > 1) return { kind: 'unit', unit };
    if (animals === 0 && !cells.some((c) => b.marks[c] === 'unknown')) return { kind: 'unit', unit };
  }
  for (let cell = 0; cell < b.marks.length; cell++) {
    if (b.marks[cell] !== 'animal') continue;
    if (neighbors8(b.n, cell).some((nb) => b.marks[nb] === 'animal')) return { kind: 'touching' };
  }
  return null;
}

const CHEAP: readonly Technique[] = [
  placedElimination,
  singleCandidate,
  regionInOneLine,
  lineInOneRegion,
  pigeonhole,
  neighborWipeout,
];

/** Apply basic + intermediate techniques to a fixpoint; returns the conflict found, or null. */
function propagateToConflict(start: LogicBoard): Conflict | null {
  let b = start;
  for (;;) {
    const conflict = findConflict(b);
    if (conflict) return conflict;
    let next: Deduction | null = null;
    for (const t of CHEAP) {
      next = t.find(b);
      if (next) break;
    }
    if (!next) return null;
    b = applyDeduction(b, next);
  }
}

const contradiction: Technique = {
  id: 'contradiction',
  tier: 'advanced',
  find(b) {
    for (let cell = 0; cell < b.marks.length; cell++) {
      if (b.marks[cell] !== 'unknown') continue;
      const marks = b.marks.slice();
      marks[cell] = 'animal';
      const conflict = propagateToConflict({ n: b.n, regions: b.regions, marks });
      if (conflict?.kind === 'unit') return deduction(this.id, this.tier, [cell], [], [conflict.unit]);
      if (conflict) return { ...deduction(this.id, this.tier, [cell], [], []), reason: 'touching' };
    }
    return null;
  },
};

/** Cheapest first. */
export const TECHNIQUES: ReadonlyArray<Technique> = [...CHEAP, contradiction];
