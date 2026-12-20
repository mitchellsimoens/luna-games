import { describe, expect, it } from 'vitest';
import { explainDeduction } from './explain';
import type { Deduction, TechniqueId, Unit } from './state';

const name = (id: number) => ['purple', 'green', 'blue', 'red'][id];
const row = (index: number): Unit => ({ kind: 'row', index });
const col = (index: number): Unit => ({ kind: 'col', index });
const region = (index: number): Unit => ({ kind: 'region', index });
const make = (technique: TechniqueId, because: Unit[]): Deduction => ({
  technique,
  tier: 'basic',
  eliminate: [],
  place: [],
  because,
});

describe('explainDeduction', () => {
  it('region-in-one-line', () => {
    expect(explainDeduction(make('region-in-one-line', [region(0), row(2)]), name, 'cat')).toBe(
      'The purple color only fits in row 3, so nothing else in row 3 can be a cat.',
    );
    expect(explainDeduction(make('region-in-one-line', [region(1), col(0)]), name, 'cat')).toBe(
      'The green color only fits in column 1, so nothing else in column 1 can be a cat.',
    );
  });

  it('line-in-one-region', () => {
    expect(explainDeduction(make('line-in-one-region', [col(3), region(2)]), name, 'cat')).toBe(
      'The cat in column 4 has to be in the blue color, so nothing else in the blue color can be a cat.',
    );
  });

  it('placed-elimination', () => {
    expect(explainDeduction(make('placed-elimination', [row(0), col(1), region(3)]), name, 'cat')).toBe(
      'There is a cat in row 1 and column 2, so the rest of its row, column and red color, and every touching square, can’t be a cat.',
    );
  });

  it('single-candidate', () => {
    expect(explainDeduction(make('single-candidate', [row(2)]), name, 'cat')).toBe(
      'Row 3 has only one square left, so the cat goes there!',
    );
    expect(explainDeduction(make('single-candidate', [region(0)]), name, 'cat')).toBe(
      'The purple color has only one square left, so the cat goes there!',
    );
  });

  it('pigeonhole (regions in lines)', () => {
    expect(
      explainDeduction(make('pigeonhole', [region(0), region(1), row(3), row(4)]), name, 'cat'),
    ).toBe(
      'The purple and green colors only fit in rows 4 and 5, so nothing else in those rows can be a cat.',
    );
  });

  it('pigeonhole (lines in regions)', () => {
    expect(
      explainDeduction(make('pigeonhole', [col(0), col(1), col(4), region(0), region(1), region(2)]), name, 'owl'),
    ).toBe(
      'Columns 1, 2 and 5 can only have their owls in the purple, green and blue colors, so nothing else in those colors can be an owl.',
    );
  });

  it('pluralizes animal names', () => {
    const d = make('pigeonhole', [col(0), col(1), region(0), region(1)]);
    expect(explainDeduction(d, name, 'fox')).toContain('their foxes in the');
    expect(explainDeduction(d, name, 'wolf')).toContain('their wolves in the');
    expect(explainDeduction(d, name, 'bunny')).toContain('their bunnies in the');
    expect(explainDeduction(d, name, 'owl')).toContain('their owls in the');
  });

  it('neighbor-wipeout', () => {
    expect(explainDeduction(make('neighbor-wipeout', [region(1)]), name, 'cat')).toBe(
      'A cat here would leave no room for a cat in the green color, so this square is empty.',
    );
  });

  it('contradiction', () => {
    expect(explainDeduction(make('contradiction', [row(5)]), name, 'cat')).toBe(
      'If a cat were here, it would cause a problem in row 6, so this square is empty.',
    );
  });

  it('contradiction from touching animals', () => {
    const d: Deduction = { ...make('contradiction', []), reason: 'touching' };
    expect(explainDeduction(d, name, 'cat')).toBe('If a cat hid there, it would touch another cat.');
  });
});
