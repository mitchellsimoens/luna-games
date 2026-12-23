import type { Mesh } from 'three'
import { ball, box, cylinder, fuseParts, type PropBuilder } from '../../../engines/business-sim'
import { BRASS, CHERRY, CHERRY_DARK, GREENS, IRON, LINEN, PANCAKE, PASTA, STEEL, TEAL, TIMBER, TIMBER_DARK, solid } from './palette'

/** A chair for somebody who faces the table. `out` is the side away from it: -1 for left, 1 for right. */
const chair = (x: number, out: 1 | -1) => [
  box(TIMBER_DARK, [0.5, 0.26, 0.5], [x, 0, 0]),
  box(CHERRY, [0.52, 0.08, 0.52], [x, 0.26, 0]),
  box(TIMBER_DARK, [0.08, 0.78, 0.54], [x + out * 0.28, 0, 0]),
]

/** Parts of each plate below. A dish is shown or hidden whole. */
const PLATE_PARTS = 4
const spaghettiPlate = (x: number, y: number, z: number) => [
  cylinder('#ffffff', 0.19, 0.03, [x, y, z]),
  ball(PASTA, 0.14, [x, y + 0.04, z], 0.6),
  ball('#d9553f', 0.08, [x, y + 0.11, z], 0.6),
  ball(GREENS, 0.03, [x + 0.02, y + 0.16, z + 0.02]),
]
const pancakePlate = (x: number, y: number, z: number) => [
  cylinder('#ffffff', 0.19, 0.03, [x, y, z]),
  cylinder(PANCAKE, 0.14, 0.06, [x, y + 0.03, z]),
  cylinder('#eab566', 0.13, 0.05, [x + 0.01, y + 0.1, z]),
  box('#fff3b0', [0.08, 0.04, 0.08], [x, y + 0.15, z]),
]

/** The top of the tablecloth, where everything on a dining table stands. */
const TABLE_TOP = 0.56

/** The table in its white cloth, and the guest's chair. */
const tableAndChair = (guest: 1 | -1) => [
  box(CHERRY, [0.94, 0.4, 0.94], [0, 0.14, 0]),
  cylinder(TIMBER_DARK, 0.3, 0.14),
  box(LINEN, [0.98, 0.05, 0.98], [0, 0.51, 0]),
  box(LINEN, [0.7, 0.16, 0.99], [0, 0.38, 0]),
  box(LINEN, [0.99, 0.16, 0.7], [0, 0.38, 0]),
  ...chair(guest * 0.98, guest),
]
const flowers = (y = TABLE_TOP) => [
  cylinder(BRASS, 0.07, 0.16, [0, y, 0], 0.05),
  ball('#f2788f', 0.09, [-0.05, y + 0.22, 0.02]),
  ball(PASTA, 0.08, [0.08, y + 0.2, -0.03]),
  ball(GREENS, 0.07, [0.01, y + 0.15, 0.08]),
]
/** A place mat, a glass of water and two bread rolls. */
const placeSetting = (guest: 1 | -1, y = TABLE_TOP) => [
  cylinder(CHERRY, 0.27, 0.012, [guest * 0.16, y, 0]),
  cylinder('#9ed3e6', 0.07, 0.17, [-guest * 0.1, y, -0.3]),
  ball(PANCAKE, 0.11, [-guest * 0.28, y + 0.06, 0.14], 0.7),
  ball(PANCAKE, 0.1, [-guest * 0.3, y + 0.06, -0.06], 0.7),
]
/** Stacked plates, crumbs, a crumpled napkin and a cup on its side. */
const dirtyDishes = (guest: 1 | -1, y = TABLE_TOP) => {
  const napkin = box(CHERRY, [0.2, 0.05, 0.2], [-guest * 0.26, y, 0.22])
  napkin.rotation.y = 0.6
  const cup = cylinder('#9ed3e6', 0.07, 0.17, [-0.12, y + 0.07, -0.3])
  cup.rotation.z = 1.5
  return [
    cylinder('#ffffff', 0.22, 0.03, [guest * 0.14, y, 0.04]),
    cylinder('#ffffff', 0.18, 0.03, [guest * 0.17, y + 0.03, 0.02]),
    ball('#d9553f', 0.08, [guest * 0.12, y + 0.07, 0.04], 0.3),
    ball(PASTA, 0.05, [-guest * 0.2, y + 0.02, -0.08], 0.6),
    ball(PASTA, 0.04, [guest * 0.3, y + 0.02, 0.34], 0.6),
    napkin,
    cup,
  ]
}

/**
 * A white tablecloth over a cherry one. Flowers when it is free, a place laid for a guest, their dish once
 * it has come, or dirty dishes.
 */
export const diningTableOf =
  (guest: 1 | -1, furniture: (guest: 1 | -1) => Mesh[] = tableAndChair): PropBuilder =>
  () => {
    const plateAt = [guest * 0.16, TABLE_TOP + 0.012, 0] as const
    const { object, show } = fuseParts(furniture(guest), {
      free: flowers(),
      laid: placeSetting(guest),
      dirty: dirtyDishes(guest),
      emptyPlate: [cylinder('#ffffff', 0.22, 0.03, [...plateAt])],
      spaghetti: spaghettiPlate(...plateAt),
      pancakes: pancakePlate(...plateAt),
    })
    return {
      object,
      update({ slots }, served) {
        const [status] = slots
        const laid = status === 'inUse'
        const [spaghetti, pancakes] = ['spaghetti', 'pancakes'].map((dish) => served.includes(dish))
        show({
          free: status === 'free' || status === 'reserved', laid, dirty: status === 'blocked',
          emptyPlate: laid && !spaghetti && !pancakes, spaghetti, pancakes,
        })
      },
    }
  }

/** A range with a pot of pasta, a small pot, and a pan with a pancake in it. Two tiles wide. */
const range = (hob = 0.66): Mesh[] => [
  box(STEEL, [1.94, 0.6, 0.84]),
  box(IRON, [1.96, 0.06, 0.88], [0, 0.6, 0]),
  box(STEEL, [1.94, 0.62, 0.1], [0, 0.6, -0.42]),
  box(CHERRY, [1.96, 0.1, 0.14], [0, 1.2, -0.42]),
  ...[-0.48, 0.48].flatMap((x) => [
    box(IRON, [0.74, 0.32, 0.03], [x, 0.08, 0.42]),
    box(BRASS, [0.62, 0.05, 0.06], [x, 0.43, 0.44]),
  ]),
  ...[-0.75, -0.45, -0.15, 0.15, 0.45, 0.75].map((x) => ball(BRASS, 0.045, [x, 0.55, 0.43])),
  cylinder(CHERRY, 0.27, 0.32, [-0.58, hob, 0.02]),
  cylinder('#f7e3a1', 0.23, 0.012, [-0.58, hob + 0.32, 0.02]),
  ...[-0.68, -0.5, -0.58].map((x, i) => ball(PASTA, 0.09, [x, hob + 0.33, i * 0.1 - 0.08], 0.5)),
  ...[-0.9, -0.26].map((x) => box(IRON, [0.12, 0.05, 0.12], [x, hob + 0.22, 0.02])),
  cylinder(TEAL, 0.17, 0.22, [0.04, hob, -0.14]),
  cylinder(STEEL, 0.18, 0.03, [0.04, hob + 0.22, -0.14]),
  ball(IRON, 0.05, [0.04, hob + 0.28, -0.14]),
  cylinder(IRON, 0.25, 0.07, [0.6, hob, 0], 0.27),
  cylinder(PANCAKE, 0.19, 0.03, [0.6, hob + 0.06, 0]),
  box(TIMBER_DARK, [0.07, 0.05, 0.36], [0.6, hob + 0.03, 0.38]),
]

/** A tall steel fridge with a drawing stuck to its door. */
const fridge = (): Mesh[] => [
  box(STEEL, [0.86, 1.3, 0.74], [0, 0, -0.08]),
  box('#dbe3e7', [0.8, 0.44, 0.04], [0, 0.82, 0.3]),
  box('#dbe3e7', [0.8, 0.72, 0.04], [0, 0.06, 0.3]),
  box(IRON, [0.05, 0.26, 0.06], [0.3, 0.9, 0.33]),
  box(IRON, [0.05, 0.36, 0.06], [0.3, 0.32, 0.33]),
  box(PASTA, [0.22, 0.22, 0.02], [-0.12, 0.92, 0.33]),
  ball(CHERRY, 0.05, [-0.12, 1.03, 0.34]),
]

/** A sink, with a pot of basil growing beside it. Two tiles wide. */
const sink = (): Mesh[] => [
  box(TIMBER, [1.96, 0.58, 0.8]),
  box(LINEN, [2, 0.07, 0.84], [0, 0.58, 0]),
  box(STEEL, [0.6, 0.02, 0.44], [-0.5, 0.645, 0.05]),
  box('#9ed3e6', [0.5, 0.02, 0.34], [-0.5, 0.655, 0.05]),
  cylinder(IRON, 0.035, 0.3, [-0.5, 0.65, -0.3]),
  box(IRON, [0.06, 0.05, 0.28], [-0.5, 0.93, -0.2]),
  cylinder('#e2725b', 0.13, 0.2, [0.5, 0.65, 0], 0.17),
  ball(GREENS, 0.21, [0.5, 0.98, 0]),
  ball('#6fb56f', 0.13, [0.62, 1.1, 0.06]),
  ball('#3f8f5b', 0.12, [0.37, 1.06, 0.04]),
]

/** Moves newly made parts sideways, all together. */
const shifted = (parts: Mesh[], by: number): Mesh[] => {
  for (const part of parts) part.position.x += by
  return parts
}

/** The back wall of the kitchen, five tiles wide: one shape, so it is drawn at one go. */
const stove: PropBuilder = () => ({
  object: solid(...shifted(fridge(), -2), ...shifted(range(), -0.5), ...shifted(sink(), 1.5)),
})

/** Where cooked food waits, spaghetti at the back and pancakes in front. Beyond it stand fruit and spoons. */
const pass: PropBuilder = ({ w }) => {
  const left = -w / 2
  const top = 0.64
  const [fruit, spoons] = [left + 3.6, left + 4.5]
  const counter = [
    box(CHERRY, [w * 0.98, 0.56, 0.66]),
    ...Array.from({ length: w }, (_, i) => box(CHERRY_DARK, [0.78, 0.34, 0.03], [left + i + 0.5, 0.1, 0.33])),
    box(LINEN, [w, 0.08, 0.86], [0, 0.56, 0]),
    ...[0.12, 2.88].map((x) => box(BRASS, [0.06, 0.62, 0.06], [left + x, top, -0.36])),
    box(BRASS, [2.84, 0.06, 0.08], [left + 1.5, 1.24, -0.36]),
    cylinder(BRASS, 0.12, 0.08, [left + 2.7, top, 0.1]),
    ball(BRASS, 0.1, [left + 2.7, 0.73, 0.1], 0.8),
    cylinder(TIMBER, 0.14, 0.1, [fruit, top, 0], 0.22),
    ball(CHERRY, 0.1, [fruit - 0.08, 0.78, 0.02]),
    ball(PASTA, 0.1, [fruit + 0.08, 0.78, 0.05]),
    ball(GREENS, 0.1, [fruit, 0.8, -0.09]),
    cylinder(TEAL, 0.09, 0.18, [spoons, top, -0.05]),
    ...[-0.04, 0.04].map((x) => box(BRASS, [0.03, 0.16, 0.03], [spoons + x, 0.8, -0.05])),
  ]
  const places = [0.45, 1.05, 1.65, 2.25].map((x) => left + x)
  const { object, show } = fuseParts(counter, {
    spaghetti: places.flatMap((x) => spaghettiPlate(x, top, -0.18)),
    pancakes: places.flatMap((x) => pancakePlate(x, top, 0.22)),
  })
  const parts = (n = 0) => n * PLATE_PARTS
  return { object, update: ({ stock }) => show({ spaghetti: parts(stock.spaghetti), pancakes: parts(stock.pancakes) }) }
}

/** A chalkboard with today's two dishes drawn on it. */
const menuBoard: PropBuilder = () => ({
  object: solid(
    box(TIMBER, [0.8, 1.06, 0.1]),
    box('#2f3d3a', [0.66, 0.86, 0.03], [0, 0.12, 0.05]),
    box(LINEN, [0.4, 0.05, 0.02], [0, 0.84, 0.07]),
    ball(PASTA, 0.09, [-0.17, 0.64, 0.08]),
    box(LINEN, [0.24, 0.035, 0.02], [0.1, 0.62, 0.07]),
    ...[0.3, 0.36, 0.42].map((y) => box(PANCAKE, [0.18, 0.045, 0.05], [-0.17, y, 0.07])),
    box(LINEN, [0.24, 0.035, 0.02], [0.1, 0.36, 0.07]),
  ),
})

/** Black and white tiles for the kitchen, laid over the floor. */
const kitchenTiles: PropBuilder = ({ w, h }) => {
  const tiles = Array.from({ length: w * h * 4 }, (_, i) => {
    const [x, z] = [i % (w * 2), Math.floor(i / (w * 2))]
    return box((x + z) % 2 === 0 ? LINEN : '#8d9aa3', [0.5, 0.014, 0.5], [(x + 0.5 - w) / 2, 0, (z + 0.5 - h) / 2])
  })
  const object = solid(...tiles)
  object.castShadow = false
  return { object }
}

const diningRug: PropBuilder = ({ w, h }) => {
  const object = solid(
    box(CHERRY_DARK, [w * 0.96, 0.012, h * 0.96]),
    box(BRASS, [w * 0.86, 0.018, h * 0.86]),
    box(CHERRY, [w * 0.8, 0.024, h * 0.8]),
  )
  object.castShadow = false
  return { object }
}

export const restaurantProps: Record<string, PropBuilder> = {
  diningTable: diningTableOf(1), diningTableLeft: diningTableOf(-1),
  stove, pass, menuBoard, kitchenTiles, diningRug,
}
