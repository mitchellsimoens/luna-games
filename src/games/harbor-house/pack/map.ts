import type { PackInput } from '../../../engines/business-sim/headless'

/**
 *  Three rooms along the top and the lobby bottom left. The garden wing on the right is a section
 *  of its own with two more rooms, joined at the end of the hall. The east rooms lie beyond it.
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
  ],
  doors: [{ id: 'garden', tiles: [{ x: 13, y: 5 }, { x: 13, y: 6 }] }],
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
