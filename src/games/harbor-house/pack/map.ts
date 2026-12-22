import type { PackInput } from '../../../engines/business-sim/headless'

/**
 *  Three rooms along the top, the lobby bottom left, and a new wing on the right
 *  ('a' tiles) that opens later with two more rooms.
 */
export const map: PackInput['map'] = {
  rows: [
    '#################',
    '#...#...#...#aaa#',
    '#...#...#...#aaa#',
    '#...#...#...#aaa#',
    '##.###.###.###a##',
    '#::::::::::::aaa#',
    '#::::::::::::aaa#',
    '#.......#####a###',
    '#.......#   #aaa#',
    '#.......#   #aaa#',
    '#.......#   #aaa#',
    '###..####   #####',
  ],
  zones: [{ id: 'wing', label: 'Garden wing', char: 'a' }],
  entrance: { x: 3, y: 11 },
  exit: { x: 4, y: 11 },
  decor: [
    { prop: 'plant', at: { x: 7, y: 7 } },
    { prop: 'bench', at: { x: 1, y: 10 } },
    { prop: 'plant', at: { x: 11, y: 5 } },
    { prop: 'rug', at: { x: 3, y: 9 }, size: { w: 2, h: 2 }, solid: false },
  ],
}
