import type { Deduction, Unit } from './state';

const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

const article = (animal: string): string => (/^[aeiou]/i.test(animal) ? 'an' : 'a');

export function plural(word: string): string {
  if (/(x|s|sh|ch)$/i.test(word)) return `${word}es`;
  if (/f$/i.test(word)) return `${word.slice(0, -1)}ves`;
  if (/[^aeiou]y$/i.test(word)) return `${word.slice(0, -1)}ies`;
  return `${word}s`;
}

const join = (parts: string[]): string =>
  parts.length <= 1 ? (parts[0] ?? '') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;

function lineLabel(u: Unit): string {
  return `${u.kind === 'row' ? 'row' : 'column'} ${u.index + 1}`;
}

function unitLabel(u: Unit, regionName: (id: number) => string): string {
  return u.kind === 'region' ? `the ${regionName(u.index)} color` : lineLabel(u);
}

function linesLabel(lines: Unit[]): { words: string; noun: string } {
  const noun = lines[0].kind === 'row' ? 'rows' : 'columns';
  return { words: join(lines.map((l) => String(l.index + 1))), noun };
}

/** One short, kid-friendly sentence explaining a deduction. Rows and columns are 1-based. */
export function explainDeduction(d: Deduction, regionName: (id: number) => string, animal: string): string {
  const a = `${article(animal)} ${animal}`;
  const u = d.because;
  switch (d.technique) {
    case 'region-in-one-line':
      return `The ${regionName(u[0].index)} color only fits in ${lineLabel(u[1])}, so nothing else in ${lineLabel(u[1])} can be ${a}.`;
    case 'line-in-one-region':
      return `The ${animal} in ${lineLabel(u[0])} has to be in the ${regionName(u[1].index)} color, so nothing else in the ${regionName(u[1].index)} color can be ${a}.`;
    case 'placed-elimination':
      return `There is ${a} in ${lineLabel(u[0])} and ${lineLabel(u[1])}, so the rest of its row, column and ${regionName(u[2].index)} color, and every touching square, can’t be ${a}.`;
    case 'single-candidate':
      return u[0].kind === 'region'
        ? `The ${regionName(u[0].index)} color has only one square left, so the ${animal} goes there!`
        : `${capitalize(lineLabel(u[0]))} has only one square left, so the ${animal} goes there!`;
    case 'pigeonhole':
      return explainPigeonhole(u, regionName, animal, a);
    case 'neighbor-wipeout':
      return `${capitalize(a)} here would leave no room for ${a} in ${unitLabel(u[0], regionName)}, so this square is empty.`;
    case 'contradiction':
      if (d.reason === 'touching') return `If ${a} hid there, it would touch another ${animal}.`;
      return `If ${a} were here, it would cause a problem in ${unitLabel(u[0], regionName)}, so this square is empty.`;
  }
}

function explainPigeonhole(u: Unit[], regionName: (id: number) => string, animal: string, a: string): string {
  const regions = u.filter((x) => x.kind === 'region');
  const lines = u.filter((x) => x.kind !== 'region');
  const colors = join(regions.map((r) => regionName(r.index)));
  const { words, noun } = linesLabel(lines);
  if (u[0].kind === 'region') {
    return `The ${colors} colors only fit in ${noun} ${words}, so nothing else in those ${noun} can be ${a}.`;
  }
  return `${capitalize(noun)} ${words} can only have their ${plural(animal)} in the ${colors} colors, so nothing else in those colors can be ${a}.`;
}
