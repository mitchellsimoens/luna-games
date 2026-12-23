import { ball, box, cylinder, fuseParts, type PropBuilder, type SceneKit } from '../../../engines/business-sim'
import { bakeryProps } from './bakery'
import { driveThruProps } from './driveThru'
import { COCOA, CREAM, LEAF, LEAF_LIGHT, MINT, ROAD, STEEL, TERRACOTTA, TERRACOTTA_DARK, WOOD, solid } from './palette'

const counter: PropBuilder = ({ w }) => ({
  object: solid(
    box(TERRACOTTA, [w * 0.96, 0.6, 0.7]),
    box(CREAM, [w, 0.08, 0.84], [0, 0.6, 0]),
    box(COCOA, [0.42, 0.3, 0.3], [w * 0.22, 0.68, 0]),
    box(MINT, [0.32, 0.18, 0.04], [w * 0.22, 0.76, -0.16]),
  ),
})

const machine: PropBuilder = () => {
  const beans = [0, 1, 2].map((i) => box('#5b3a29', [0.22, 0.07, 0.22], [-0.2, 1.06 + i * 0.075, -0.1]))
  const cocoa = [0, 1, 2].map((i) => box('#c07a4b', [0.22, 0.07, 0.22], [0.2, 1.06 + i * 0.075, -0.1]))
  const body = [
    box(WOOD, [0.96, 0.5, 0.8]),
    box(STEEL, [0.8, 0.55, 0.56], [0, 0.5, -0.06]),
    box(TERRACOTTA, [0.82, 0.12, 0.58], [0, 0.94, -0.06]),
    box('#4b5560', [0.56, 0.26, 0.04], [0, 0.56, 0.23]),
    cylinder(CREAM, 0.08, 0.13, [0, 0.52, 0.3]),
  ]
  const { object, show } = fuseParts(body, { beans, cocoa })
  return {
    object,
    update: ({ stock }) => show({ beans: Math.ceil((stock.coffeeMix ?? 0) / 2), cocoa: Math.ceil((stock.cocoaMix ?? 0) / 2) }),
  }
}

const pantry: PropBuilder = ({ w }) => ({
  object: solid(
    box(WOOD, [w * 0.96, 1.2, 0.2], [0, 0, -0.35]),
    ...[0.05, 0.5, 0.95].map((y) => box('#94663f', [w * 0.96, 0.05, 0.7], [0, y, 0])),
    box('#8b5a3c', [0.4, 0.34, 0.4], [-0.6, 0.1, 0.05]),
    box('#d9a066', [0.42, 0.3, 0.4], [0.1, 0.1, 0.05]),
    box(CREAM, [0.4, 0.3, 0.38], [0.62, 0.1, 0.05]),
    ball('#8b5a3c', 0.19, [-0.5, 0.72, 0.05]),
    cylinder(MINT, 0.13, 0.3, [0.05, 0.55, 0.05]),
    cylinder(TERRACOTTA, 0.13, 0.3, [0.5, 0.55, 0.05]),
  ),
})

const pastryCase: PropBuilder = ({ w }) => {
  const pastries = [-0.7, -0.35, 0, 0.35, 0.7].map((x) => ball('#e0a04f', 0.14, [x, 0.72, 0.08], 0.65))
  const cabinet = [
    box(TERRACOTTA, [w * 0.96, 0.5, 0.78]),
    box(CREAM, [w * 0.98, 0.09, 0.82], [0, 0.5, 0]),
    box(WOOD, [w * 0.96, 0.05, 0.4], [0, 1.0, -0.2]),
    box(WOOD, [0.05, 0.5, 0.4], [-w * 0.46, 0.55, -0.2]),
    box(WOOD, [0.05, 0.5, 0.4], [w * 0.46, 0.55, -0.2]),
  ]
  const { object, show } = fuseParts(cabinet, { pastries })
  return { object, update: ({ stock }) => show({ pastries: stock.pastry ?? 0 }) }
}

const shelf: PropBuilder = ({ w }) => {
  const cups = (color: string, z: number) => [-1, -0.35, 0.3, 0.95].map((x) => cylinder(color, 0.09, 0.2, [x, 0.68, z], 0.12))
  const coffee = cups('#fffdf8', -0.16)
  const cocoa = cups('#e6b18f', 0.18)
  const board = [box(WOOD, [w * 0.97, 0.6, 0.66]), box(CREAM, [w, 0.08, 0.82], [0, 0.6, 0])]
  const { object, show } = fuseParts(board, { coffee, cocoa })
  return { object, update: ({ stock }) => show({ coffee: stock.coffee ?? 0, cocoa: stock.cocoa ?? 0 }) }
}

/** A big cup on a saucer with a biscuit, in the middle: whoever drinks it may sit on either side. */
const served = (cup: string, drink: string) => [
  cylinder('#fffdf8', 0.25, 0.03, [0, 0.57, 0.06]),
  cylinder(cup, 0.13, 0.2, [0, 0.6, 0.06], 0.17),
  cylinder(drink, 0.145, 0.012, [0, 0.795, 0.06]),
  ball('#e0a04f', 0.07, [0.2, 0.63, 0.14], 0.6),
]

/** A table with flowers, with the drink somebody is having, or with crumbs and a cup left behind. */
const table: PropBuilder = () => {
  const flowers = [cylinder(MINT, 0.06, 0.14, [0, 0.58, 0]), ball('#f2788f', 0.09, [0, 0.8, 0])]
  const mess = [
    cylinder('#fffdf8', 0.09, 0.14, [0.14, 0.58, 0.08]),
    cylinder('#fffdf8', 0.17, 0.02, [-0.13, 0.58, -0.08]),
    ball('#c98a4b', 0.04, [-0.05, 0.6, 0.2]),
    ball('#c98a4b', 0.035, [0.2, 0.6, -0.18]),
  ]
  const stool = (x: number) => [cylinder(COCOA, 0.05, 0.26, [x, 0, 0]), cylinder(TERRACOTTA, 0.24, 0.07, [x, 0.26, 0])]
  const seats = [cylinder(COCOA, 0.07, 0.5), cylinder(CREAM, 0.42, 0.07, [0, 0.5, 0]), ...stool(-0.98), ...stool(0.98)]
  const { object, show } = fuseParts(seats, { flowers, mess, coffee: served('#fffdf8', '#6b4631'), cocoa: served('#e08f6a', '#fff4e0') })
  return {
    object,
    update({ slots }, items) {
      const used = slots.includes('blocked')
      const [coffee, cocoa] = ['coffee', 'cocoa'].map((drink) => items.includes(drink))
      show({ flowers: !used && !coffee && !cocoa, mess: used, coffee, cocoa })
    },
  }
}

const plant: PropBuilder = () => ({
  object: solid(
    cylinder(TERRACOTTA, 0.19, 0.34, [0, 0, 0], 0.25),
    ball(LEAF, 0.3, [0, 0.66, 0], 1.2),
    ball(LEAF_LIGHT, 0.2, [0.14, 0.9, 0.06]),
  ),
})
const menu: PropBuilder = () => ({
  object: solid(
    box(WOOD, [0.72, 1.0, 0.1]),
    box('#3c4a44', [0.58, 0.8, 0.03], [0, 0.12, 0.06]),
    ...[0.72, 0.54, 0.36].map((y, i) => box(CREAM, [0.4 - i * 0.07, 0.04, 0.02], [0, y, 0.08])),
  ),
})
const rug: PropBuilder = ({ w, h }) => {
  const object = solid(box(TERRACOTTA_DARK, [w * 0.94, 0.012, h * 0.94]), box('#e6a07f', [w * 0.86, 0.018, h * 0.86]))
  object.castShadow = false
  return { object }
}

const look = (
  skin: string,
  hair: string,
  top: string,
  bottom: string,
  hairStyle: SceneKit['player']['hairStyle'],
  apron?: string,
) => ({
  skin,
  hair,
  top,
  bottom,
  hairStyle,
  apron,
})

export const sceneKit: SceneKit = {
  background: '#f3dcc0',
  floor: ['#f8ead2', '#efdcbd'],
  floorAlt: ['#d8ddd6', '#cbd2ca'],
  zoneFloor: ['#f6ddcf', '#edccbb'],
  wall: '#dc8a68',
  wallTop: '#fffaf0',
  ground: '#b9c988',
  door: WOOD,
  lane: ROAD,
  props: { counter, machine, pantry, case: pastryCase, shelf, table, plant, menu, rug, ...driveThruProps, ...bakeryProps },
  player: look('#c98a5e', '#2b1c16', '#3f7d6b', COCOA, 'bun', CREAM),
  staff: [
    look('#f2c9a5', '#6b3f2a', TERRACOTTA, COCOA, 'cap', CREAM),
    look('#5f3b28', '#17110f', '#e9b949', COCOA, 'long', CREAM),
    look('#d79a6c', '#3a2418', '#3f6ea8', '#2f3b52', 'short', MINT),
  ],
  customers: [
    look('#f2c9a5', '#8a5a34', '#5b7db1', '#39424e', 'short'),
    look('#8d5a3b', '#1f1714', '#d95d6a', '#39424e', 'bun'),
    look('#e8b48c', '#d8a04a', '#7d8f69', '#54443a', 'cap'),
    look('#d79a6c', '#3a2418', '#8d6bb0', '#3f4a5a', 'long'),
    look('#5f3b28', '#17110f', '#f0b35a', '#4b5a48', 'short'),
    look('#f2c9a5', '#b9b4ae', '#6ea6a8', '#5a4a5c', 'long'),
  ],
  vehicles: [
    { body: TERRACOTTA, trim: CREAM },
    { body: '#e9b949', trim: '#fffdf8' },
    { body: MINT, trim: CREAM },
    { body: '#5b7db1', trim: '#fffdf8' },
    { body: '#f3e3c8', trim: COCOA },
    { body: '#d95d6a', trim: CREAM },
  ],
  items: {
    coffeeMix: '#6b4631',
    cocoaMix: '#c07a4b',
    pastry: '#e0a04f',
    coffee: '#fffdf8',
    cocoa: '#e6b18f',
    croissant: '#e0a04f',
    muffin: '#a8663d',
    donut: '#f59ab5',
    lemonade: '#f6dd62',
    soda: '#e4572e',
  },
}
