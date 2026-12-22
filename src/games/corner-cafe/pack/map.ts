import type { PackInput } from '../../../engines/business-sim/headless'

/** Kitchen along the top, the counter line across the middle, tables below. */
export const map: PackInput['map'] = {
  rows: [
    '#############',
    '#:::::::::::#',
    '#:::::::::::#',
    '#:::::::::::#',
    '#...........#',
    '#...........#',
    '#...........#',
    '#...........#',
    '#...........#',
    '#...........#',
    '#...........#',
    '###..########',
  ],
  entrance: { x: 3, y: 11 },
  exit: { x: 4, y: 11 },
  decor: [
    { prop: 'plant', at: { x: 1, y: 10 } },
    { prop: 'plant', at: { x: 11, y: 5 } },
    { prop: 'menu', at: { x: 1, y: 5 } },
    { prop: 'rug', at: { x: 7, y: 7 }, size: { w: 3, h: 3 }, solid: false },
  ],
}
