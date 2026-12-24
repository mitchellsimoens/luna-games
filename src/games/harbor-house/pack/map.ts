import type { PackInput } from '../../../engines/business-sim/headless'
import { FRONT_ROW, frontDoor, outsideSections, terraceDoor } from './outsideMap'

/**
 *  Three rooms along the top and the lobby bottom left. The garden wing on the right is a section
 *  of its own with two more rooms, joined at the end of the hall. The east rooms lie beyond it.
 *  The restaurant is reached through the lobby's right wall and widens out below the garden wing.
 */
export const map: PackInput['map'] = {
  rows: [
    '#############',
    '#...#...#...#',
    '#...#...#...#',
    '#...#...#...#',
    '##.###.###.###',
    '#::::::::::::#',
    '#::::::::::::#',
    '#.......#####',
    '#.......#',
    '#.......#',
    '#.......#',
    '###..####',
    FRONT_ROW,
  ],
  doors: [
    { id: 'garden', tiles: [{ x: 13, y: 5 }, { x: 13, y: 6 }] },
    { id: 'restaurant', tiles: [{ x: 8, y: 8 }, { x: 8, y: 9 }] },
    frontDoor,
  ],
  sections: [
    {
      id: 'wing',
      label: 'Garden wing',
      icon: '🌿',
      at: { x: 12, y: 0 },
      rows: [
        '#####',
        '#...#',
        '#...#',
        '#...#',
        '##.##',
        ' #..#',
        ' #..#',
        '#.###',
        '#...#',
        '#...#',
        '#...#',
        '#####',
      ],
      doors: [
        { id: 'hall', tiles: [{ x: 1, y: 5 }, { x: 1, y: 6 }] },
        { id: 'east', tiles: [{ x: 4, y: 5 }, { x: 4, y: 6 }] },
      ],
    },
    {
      id: 'east',
      label: 'East rooms',
      icon: '🌅',
      at: { x: 16, y: 0 },
      rows: [
        '#########',
        '#...#...#',
        '#...#...#',
        '#...#...#',
        '##.###.##',
        '#.......#',
        '#.......#',
        '#####.###',
        '    #...#',
        '    #...#',
        '    #...#',
        '    #####',
      ],
      doors: [{ id: 'hall', tiles: [{ x: 0, y: 5 }, { x: 0, y: 6 }] }],
      decor: [
        { prop: 'plant', at: { x: 7, y: 5 } },
        { prop: 'rug', at: { x: 3, y: 5 }, size: { w: 3, h: 2 }, solid: false },
      ],
    },
    {
      id: 'restaurant',
      label: 'Restaurant',
      icon: '🍽️',
      at: { x: 8, y: 7 },
      rows: [
        '#####',
        '#...#',
        '#...#',
        '#...#',
        '#...#######',
        '#.........#',
        '#.........#',
        '#.........#',
        '#.........#',
        '#.........#',
        '#.........#',
        '#.........#',
        '###########',
      ],
      doors: [{ id: 'lobby', tiles: [{ x: 0, y: 1 }, { x: 0, y: 2 }] }, terraceDoor],
      decor: [
        { prop: 'menuBoard', at: { x: 3, y: 2 } },
        { prop: 'kitchenTiles', at: { x: 5, y: 5 }, size: { w: 5, h: 2 }, solid: false },
        { prop: 'diningRug', at: { x: 1, y: 1 }, size: { w: 2, h: 5 }, solid: false },
        { prop: 'diningRug', at: { x: 4, y: 8 }, size: { w: 3, h: 3 }, solid: false },
      ],
    },
    ...outsideSections,
  ],
  entrance: { x: 3, y: 11 },
  exit: { x: 4, y: 11 },
  decor: [
    { prop: 'plant', at: { x: 7, y: 7 } },
    { prop: 'bench', at: { x: 1, y: 10 } },
    { prop: 'plant', at: { x: 11, y: 5 } },
    { prop: 'rug', at: { x: 3, y: 9 }, size: { w: 2, h: 2 }, solid: false },
  ],
}
