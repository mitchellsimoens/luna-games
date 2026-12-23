import type { PackInput } from '../../../engines/business-sim/headless'
import { bakerySection } from './bakery'
import { driveThruSection } from './driveThru'

/**
 * Kitchen along the top, the counter line across the middle, tables below. Through the
 * right wall are two sections: the drive-thru beside the kitchen, and the bigger dining room below it.
 */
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
  doors: [
    { id: 'dining', tiles: [{ x: 12, y: 7 }, { x: 12, y: 8 }] },
    { id: 'driveThru', tiles: [{ x: 12, y: 2 }, { x: 12, y: 3 }] },
    { id: 'bakery', tiles: [{ x: 8, y: 11 }, { x: 9, y: 11 }] },
  ],
  sections: [
    {
      id: 'dining',
      label: 'Bigger dining room',
      icon: '🍰',
      at: { x: 12, y: 5 },
      rows: [
        '#########',
        '#.......#',
        '#.......#',
        '#.......#',
        '#.......#',
        '#.......#',
        '#########',
      ],
      doors: [{ id: 'cafe', tiles: [{ x: 0, y: 2 }, { x: 0, y: 3 }] }],
      decor: [
        { prop: 'plant', at: { x: 7, y: 1 } },
        { prop: 'plant', at: { x: 7, y: 5 } },
        { prop: 'rug', at: { x: 3, y: 2 }, size: { w: 3, h: 3 }, solid: false },
      ],
    },
    driveThruSection,
    bakerySection,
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
