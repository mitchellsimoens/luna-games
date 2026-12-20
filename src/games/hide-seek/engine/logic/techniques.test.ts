import { describe, expect, it } from 'vitest';
import { TECHNIQUES } from './techniques';
import { applyDeduction, type TechniqueId } from './state';
import { BLANK6, R6, boardFrom } from './testBoards';

const find = (id: TechniqueId, marks: string[]) => {
  const t = TECHNIQUES.find((x) => x.id === id);
  if (!t) throw new Error(`no technique ${id}`);
  return t.find(boardFrom(R6, marks));
};
const withRow = (r: number, row: string) => BLANK6.map((m, i) => (i === r ? row : m));

describe('techniques', () => {
  it('placed-elimination clears row, col, region and neighbours', () => {
    const d = find('placed-elimination', withRow(0, '.A....'));
    expect(d).toMatchObject({ technique: 'placed-elimination', tier: 'basic', place: [] });
    expect([...d!.eliminate].sort((a, b) => a - b)).toEqual([0, 2, 3, 4, 5, 6, 7, 8, 12, 13, 19, 25, 31]);
    expect(d!.because).toEqual([
      { kind: 'row', index: 0 },
      { kind: 'col', index: 1 },
      { kind: 'region', index: 0 },
    ]);
  });

  it('single-candidate places the last cell of a row', () => {
    const d = find('single-candidate', withRow(2, 'xxx.xx'));
    expect(d).toMatchObject({ technique: 'single-candidate', tier: 'basic', place: [15], eliminate: [] });
    expect(d!.because).toEqual([{ kind: 'row', index: 2 }]);
  });

  it('region-in-one-line removes the rest of the row', () => {
    const d = find('region-in-one-line', withRow(4, '....x.'));
    expect(d).toMatchObject({ technique: 'region-in-one-line', tier: 'basic', eliminate: [30, 31], place: [] });
    expect(d!.because).toEqual([
      { kind: 'region', index: 1 },
      { kind: 'row', index: 5 },
    ]);
  });

  it('line-in-one-region removes the rest of the region', () => {
    const d = find('line-in-one-region', withRow(0, '...xxx'));
    expect(d).toMatchObject({ technique: 'line-in-one-region', tier: 'basic', eliminate: [6, 7, 12], place: [] });
    expect(d!.because).toEqual([
      { kind: 'row', index: 0 },
      { kind: 'region', index: 0 },
    ]);
  });

  it('pigeonhole: two regions confined to two rows', () => {
    const d = find('pigeonhole', withRow(3, 'x.....'));
    expect(d).toMatchObject({ technique: 'pigeonhole', tier: 'intermediate', eliminate: [26, 27, 29], place: [] });
    expect(d!.because).toEqual([
      { kind: 'region', index: 1 },
      { kind: 'region', index: 5 },
      { kind: 'row', index: 4 },
      { kind: 'row', index: 5 },
    ]);
  });

  it('pigeonhole mirror: two rows confined to two regions', () => {
    const d = find('pigeonhole', withRow(1, '....xx'));
    expect(d).toMatchObject({ technique: 'pigeonhole', eliminate: [12, 15], place: [] });
    expect(d!.because).toEqual([
      { kind: 'row', index: 0 },
      { kind: 'row', index: 1 },
      { kind: 'region', index: 0 },
      { kind: 'region', index: 2 },
    ]);
  });

  it('neighbor-wipeout removes a cell whose animal would empty a region', () => {
    const marks = BLANK6.map((m, i) => (i === 5 ? '..xx.x' : m));
    const d = find('neighbor-wipeout', marks);
    expect(d).toMatchObject({ technique: 'neighbor-wipeout', tier: 'intermediate', eliminate: [4], place: [] });
    expect(d!.because).toEqual([{ kind: 'region', index: 1 }]);
  });

  it('applyDeduction returns a new board', () => {
    const b = boardFrom(R6, BLANK6);
    const d = { technique: 'single-candidate' as const, tier: 'basic' as const, eliminate: [0], place: [1], because: [] };
    const next = applyDeduction(b, d);
    expect(next).not.toBe(b);
    expect(b.marks[0]).toBe('unknown');
    expect(next.marks[0]).toBe('x');
    expect(next.marks[1]).toBe('animal');
  });

  it('basic techniques and pigeonhole find nothing on an empty board', () => {
    for (const t of TECHNIQUES.filter((x) => x.tier === 'basic' || x.id === 'pigeonhole')) {
      expect(t.find(boardFrom(R6, BLANK6)), t.id).toBeNull();
    }
  });
});
