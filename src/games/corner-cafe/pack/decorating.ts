/** What she can make hers: the café floor, the kitchen, the dining room and the bakery. */
import type { PackInput } from '../../../engines/business-sim/headless'

type Decorating = NonNullable<PackInput['decorating']>
type Part = Decorating['parts'][number]
type Spot = Decorating['spots'][number]
type Option = Part['options'][number]
type Layout = NonNullable<Spot['layouts']>[number]

/** The id also picks the shape that is drawn. The first colour is the main one. */
const free = (id: string, label: string, main: string, trim: string): Option => ({ id, label, colors: [main, trim] })
const buy = (id: string, label: string, cost: number, bonus: number, main: string, trim: string): Option => ({
  ...free(id, label, main, trim), cost, bonus,
})
const prize = (id: string, label: string, goal: string, bonus: number, main: string, trim: string): Option => ({
  ...free(id, label, main, trim), goal, bonus,
})

// The very nicest place adds 15 percent: tables 7, floor 3, walls 3 and rug 2 where people sit.
const tables: Part = {
  id: 'tables', label: 'Tables', paints: 'prop', props: ['table'],
  options: [
    free('classic', 'Café table', '#c9613f', '#fff4e0'),
    free('picnic', 'Picnic', '#e0453c', '#c99257'),
    free('tea', 'Tea party', '#f59ab5', '#8fd0c0'),
    prize('toadstool', 'Toadstools', 'happy20', 7, '#e0453c', '#f6e7c8'),
    buy('booth', 'Diner booth', 150, 7, '#d8434f', '#8fd8d2'),
    prize('cupcake', 'Cupcake', 'happy50', 7, '#f48fb1', '#b9794a'),
  ],
}

const counter: Part = {
  id: 'counter', label: 'Counter', paints: 'prop', props: ['counter', 'shelf'],
  options: [
    free('classic', 'Café front', '#c9613f', '#fff4e0'),
    free('stripes', 'Candy stripes', '#f2788f', '#fff4e0'),
    free('planks', 'Wood planks', '#b98556', '#8a5c36'),
    buy('brick', 'Brick', 120, 9, '#b5573a', '#f3dcc0'),
    buy('rainbow', 'Rainbow', 240, 9, '#8d6bb0', '#ffd95a'),
    prize('cupcake', 'Cupcake', 'pastries30', 9, '#f59ab5', '#8a5a3c'),
  ],
}

const floor: Part = {
  id: 'floor', label: 'Floor', paints: 'floor',
  options: [
    // Cream in the café and pink in the other rooms: the swatch shows one of each.
    free('classic', 'As it was', '#f8ead2', '#edccbb'),
    free('cookie', 'Cookie', '#e8c690', '#dcb478'),
    free('mint', 'Mint chip', '#d3f0e0', '#b4e0ca'),
    free('blueberry', 'Blueberry', '#d6e2fa', '#bccdf2'),
    buy('lemon', 'Lemon tart', 60, 3, '#fdf0ae', '#f8dd7c'),
    buy('strawberry', 'Strawberry milk', 90, 3, '#fbd8e2', '#f4b8ca'),
    prize('chocolate', 'Chocolate', 'cocoa80', 3, '#b98766', '#a3714f'),
    prize('checks', 'Checkers', 'ice20', 3, '#f7f3ea', '#7b8591'),
  ],
}

const walls: Part = {
  id: 'walls', label: 'Walls', paints: 'walls',
  options: [
    free('classic', 'Terracotta', '#dc8a68', '#fffaf0'),
    free('mint', 'Mint', '#8fcdb6', '#f2fff8'),
    free('honey', 'Honey', '#eeb94f', '#fff3cd'),
    free('sky', 'Sky', '#8cc4ea', '#ffffff'),
    buy('strawberry', 'Strawberry', 80, 3, '#ee8ca6', '#fff0f4'),
    buy('lavender', 'Lavender', 100, 3, '#ab95d8', '#f3edff'),
    buy('cocoa', 'Cocoa', 140, 3, '#8a5a45', '#f6d9b8'),
    prize('night', 'Starry night', 'rush', 3, '#3f5590', '#ffd95a'),
  ],
}

const rug: Part = {
  id: 'rug', label: 'Rug', paints: 'prop', props: ['rug'],
  options: [
    free('classic', 'Café rug', '#9c452b', '#e6a07f'),
    free('round', 'Round rug', '#3f8f86', '#f6e7c8'),
    free('picnic', 'Picnic blanket', '#d9545f', '#fff4e0'),
    buy('flower', 'Big flower', 70, 2, '#f48fb1', '#ffd23f'),
    prize('rainbow', 'Rainbow', 'tables', 2, '#8d6bb0', '#ffd95a'),
    prize('heart', 'Big heart', 'clear100', 2, '#e8607a', '#ffd9e0'),
  ],
}

const display: Part = {
  id: 'display', label: 'Display', paints: 'prop', props: ['bakeryCounter'],
  options: [
    free('classic', 'Bakery case', '#c9613f', '#fff4e0'),
    free('candy', 'Candy shop', '#6fc3c9', '#fff4e0'),
    buy('cupcake', 'Cupcake stall', 180, 9, '#f48fb1', '#fff1d6'),
    prize('gingerbread', 'Gingerbread house', 'boxes5', 9, '#b9733f', '#fffdf8'),
  ],
}

/** A table where stools stand left and right of it: `side` is where the customer sits. */
const at = (x: number, y: number, side: 1 | -1) => ({ at: { x, y }, work: { x: x - side, y }, slots: [{ x: x + side, y }] })

type Places = [number, number, 1 | -1][]

/** Tables in the order they are numbered, from `first`. */
const layout = (id: string, label: string, first: number, places: Places): Layout => ({
  id, label, facilities: Object.fromEntries(places.map(([x, y, side], i) => [`table${first + i}`, at(x, y, side)])),
})

const usual: Layout = { id: 'usual', label: 'Two rows' }

const spots: Spot[] = [
  {
    // No layouts: the café is the way to the dining room, and only a dead end may be rearranged.
    id: 'cafe', label: 'Café', icon: '☕', area: { x: 1, y: 6, w: 11, h: 5 }, parts: ['tables', 'floor', 'walls', 'rug'],
    facilities: ['table1', 'table2', 'table3', 'table4'],
  },
  {
    id: 'kitchen', label: 'Kitchen', icon: '🧾', area: { x: 1, y: 1, w: 11, h: 5 }, parts: ['counter', 'floor', 'walls'],
    facilities: ['counter', 'shelf', 'machine1', 'machine2', 'pantry', 'case', 'lemonade', 'sodaFridge'],
  },
  {
    id: 'dining', label: 'Dining room', icon: '🍰', section: 'dining', area: { x: 13, y: 6, w: 7, h: 5 },
    parts: ['tables', 'floor', 'walls', 'rug'], facilities: ['table5', 'table6', 'table7', 'table8'],
    layouts: [
      usual,
      layout('ring', 'In a ring', 5, [[16, 6, 1], [18, 8, -1], [14, 8, 1], [16, 10, -1]]),
      layout('zigzag', 'Zigzag', 5, [[14, 6, 1], [17, 7, -1], [14, 9, 1], [17, 10, -1]]),
    ],
  },
  {
    id: 'bakery', label: 'Bakery', icon: '🥐', section: 'bakery', area: { x: 6, y: 12, w: 6, h: 5 },
    parts: ['display', 'floor', 'walls'], facilities: ['bakeTable', 'boxCounter'],
  },
]

export const decorating: Decorating = { spots, parts: [tables, counter, floor, walls, rug, display] }
