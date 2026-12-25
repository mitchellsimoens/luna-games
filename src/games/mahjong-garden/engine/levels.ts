export const LEVEL_IDS = ['easy', 'medium', 'hard', 'expert'] as const
export type LevelId = (typeof LEVEL_IDS)[number]

export interface Shape {
  name: string
  /** From the ground up. Every layer lies on the middle of the one below, so a smaller one may sit between tiles. */
  layers: readonly (readonly string[])[]
}

const rows = (count: number, row: string): string[] => Array<string>(count).fill(row)

/** All fit in eight by nine tiles, so they stay big enough for a finger on a phone. */
export const SHAPES: Readonly<Record<LevelId, readonly Shape[]>> = {
  easy: [
    { name: 'Heart', layers: [
      ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'],
      ['.......', '.......', '.XXXXX.', '..XXX..', '...X...', '.......'],
    ] },
    { name: 'Butterfly', layers: [
      ['XX...XX', 'XXX.XXX', '.XXXXX.', 'XXX.XXX', 'XX...XX'],
      ['.......', '.XX.XX.', '..XXX..', '.XX.XX.', '.......'],
    ] },
    { name: 'Fish', layers: [
      ['.XXXX..X', 'XXXXXXXX', 'XXXXXXX.', 'XXXXXXXX', '.XXXX..X'],
      ['........', '..XX....', '.XXXX...', '..X.....', '........'],
    ] },
  ],
  medium: [
    { name: 'Cat', layers: [
      ['X......X', 'XX....XX', ...rows(4, 'XXXXXXXX'), '.XXXXXX.', '..XXXX..'],
      ['........', '........', '.XX..XX.', '.XXXXXX.', '.XXXXXX.', '..XXXX..', '...XX...', '........'],
      [...rows(4, '........'), '...XX...', ...rows(3, '........')],
    ] },
    { name: 'House', layers: [
      ['...XX...', '..XXXX..', '.XXXXXX.', 'XXXXXXXX', ...rows(4, '.XXXXXX.')],
      ['........', '........', '..XXXX..', '.XXXXXX.', '..XXXX..', '..X..X..', '..X..X..', '........'],
      [...rows(3, '........'), '..XXXX..', ...rows(4, '........')],
    ] },
    { name: 'Flower', layers: [
      ['..XXX..', '.XXXXX.', ...rows(3, 'XXXXXXX'), '.XXXXX.', '..XXX..'],
      ['.......', '..XXX..', ...rows(3, '.XXXXX.'), '..XXX..', '.......'],
      ['..X.X..', '..XXX..', '..X.X..'],
      ['X'],
    ] },
  ],
  hard: [
    { name: 'Castle', layers: [
      ['X.XXXX.X', ...rows(7, 'XXXXXXXX')],
      ['........', '.XX..XX.', ...rows(5, '.XXXXXX.'), '........'],
      ['XXXX', 'XXXX'],
    ] },
    { name: 'Pyramid', layers: [rows(7, 'XXXXXXXX'), rows(5, 'XXXXXX'), rows(3, 'XXXX'), ['XX']] },
    { name: 'Turtle', layers: [
      ['..XXXX..', '.XXXXXX.', ...rows(5, 'XXXXXXXX'), '.XXXXXX.', '..XXXX..'],
      ['.XXXX.', ...rows(5, 'XXXXXX'), '.XXXX.'],
      rows(3, 'XXXX'),
    ] },
  ],
  expert: [
    { name: 'Mountain', layers: [
      ['.XXXXXX.', ...rows(7, 'XXXXXXXX'), '.XXXXXX.'], rows(7, 'XXXXXX'), rows(5, 'XXXX'), rows(3, 'XX'), ['X', 'X'],
    ] },
    { name: 'Two hills', layers: [rows(9, 'XXXXXXXX'), rows(7, 'XXX..XXX'), rows(5, 'XX..XX'), rows(3, 'X....X')] },
    { name: 'Volcano', layers: [
      rows(9, 'XXXXXXXX'), ['XXXXXX', 'XXXXXX', ...rows(3, 'XX..XX'), 'XXXXXX', 'XXXXXX'], ['XXXX', ...rows(3, 'X..X'), 'XXXX'], ['XX', '..', '..', '..', 'XX'],
    ] },
  ],
}
