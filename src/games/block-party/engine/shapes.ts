/** The blocks. They cannot be turned, so every way round is a shape of its own. */

export interface Shape {
  id: string
  family: Family
  w: number
  h: number
  /** Filled squares, top row first. The first one is where a tapped square goes. */
  cells: readonly (readonly [x: number, y: number])[]
}

/** One drawing per family; the other ways round are worked out. */
const DRAWINGS = {
  one: ['#'],
  two: ['##'],
  three: ['###'],
  corner: ['#.', '##'],
  four: ['####'],
  square: ['##', '##'],
  hook: ['#..', '###'],
  tee: ['.#.', '###'],
  zig: ['##.', '.##'],
  five: ['#####'],
  bigCorner: ['#..', '#..', '###'],
  brick: ['###', '###'],
  bigSquare: ['###', '###', '###'],
} as const

export type Family = keyof typeof DRAWINGS
export const FAMILIES = Object.keys(DRAWINGS) as Family[]

export const FAMILY_NAMES: Readonly<Record<Family, string>> = {
  one: 'single block', two: 'bar of 2', three: 'bar of 3', corner: 'small corner', four: 'bar of 4', square: 'square',
  hook: 'hook', tee: 'T', zig: 'zigzag', five: 'bar of 5', bigCorner: 'big corner', brick: 'brick', bigSquare: 'big square',
}

const turned = (rows: readonly string[]): string[] =>
  Array.from(rows[0], (_, x) => rows.map((row) => row[x]).reverse().join(''))
const mirrored = (rows: readonly string[]): string[] => rows.map((row) => Array.from(row).reverse().join(''))

function waysRound(rows: readonly string[]): string[][] {
  const seen = new Map<string, string[]>()
  for (let way = [...rows], i = 0; i < 8; i++) {
    seen.set(way.join('/'), way)
    way = i === 3 ? mirrored(rows) : turned(way)
  }
  return [...seen.values()]
}

const ALL: readonly Shape[] = FAMILIES.flatMap((family) =>
  waysRound(DRAWINGS[family]).map((rows, i) => ({
    id: `${family}-${i}`,
    family,
    w: rows[0].length,
    h: rows.length,
    cells: rows.flatMap((row, y) => Array.from(row).flatMap((c, x) => (c === '#' ? [[x, y] as const] : []))),
  })),
)
const BY_ID = new Map(ALL.map((s) => [s.id, s]))

export const shapesOf = (family: Family): readonly Shape[] => ALL.filter((s) => s.family === family)
export const isShapeId = (id: string): boolean => BY_ID.has(id)

export function shapeOf(id: string): Shape {
  const shape = BY_ID.get(id)
  if (!shape) throw new Error(`No such block: ${id}`)
  return shape
}

/** What lies on a square: 0 for nothing, else 1 + the place of its family. It picks the colour. */
export const paintOf = (shape: Shape): number => FAMILIES.indexOf(shape.family) + 1
