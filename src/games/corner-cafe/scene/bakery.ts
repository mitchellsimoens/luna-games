import type { Mesh } from 'three'
import { ball, box, cylinder, fuseParts, type PropBuilder } from '../../../engines/business-sim'
import { COCOA, CREAM, MINT, STEEL, SUNNY, TERRACOTTA, TERRACOTTA_DARK, WOOD, solid } from './palette'

const CRUST = '#e0a04f'
const CRUMB = '#a8663d'
const ICING = '#fffdf8'
const PINK = '#f59ab5'
const PINK_DARK = '#e0708f'
const LEMON = '#f6dd62'
const SODA = '#e4572e'
const BRICK = '#b5573a'
const CHALK = '#3c4a44'
const GLASS = '#cfe8ee'

type Turns = { x?: number; y?: number; z?: number }
const turned = (part: Mesh, { x = 0, y = 0, z = 0 }: Turns): Mesh => {
  part.rotation.set(x, y, z)
  return part
}

/** A piece of a croissant lying flat: its middle, how long, and which way it points (0 is to the right). */
const roll = (color: string, x: number, y: number, z: number, length: number, way: number, from: number, to: number): Mesh => {
  const back = length / 2
  return turned(cylinder(color, from, length, [x - Math.cos(way) * back, y, z + Math.sin(way) * back], to), { y: way, z: -Math.PI / 2 })
}

/** A crescent in ridges, fat in the middle with the tips curled back, and a smile piped on top. */
const croissant = (x: number, y: number, z: number): Mesh[] => [
  roll(CRUST, x, y + 0.06, z + 0.025, 0.085, 0, 0.062, 0.062),
  ...[-1, 1].flatMap((side) => {
    // The horns mirror each other.
    const way = (angle: number) => (side > 0 ? angle : Math.PI - angle)
    return [
      roll('#cd8a38', x + side * 0.064, y + 0.05, z + 0.008, 0.065, way(0.55), 0.052, 0.04),
      roll(CRUST, x + side * 0.098, y + 0.035, z - 0.037, 0.075, way(1.25), 0.036, 0.006),
    ]
  }),
  box(ICING, [0.07, 0.012, 0.022], [x, y + 0.117, z + 0.035]),
  ...[-1, 1].map((side) => turned(box(ICING, [0.05, 0.012, 0.022], [x + side * 0.049, y + 0.114, z + 0.018]), { y: side * 0.65 })),
]

const muffin = (x: number, y: number, z: number): Mesh[] => [
  cylinder(PINK, 0.06, 0.08, [x, y, z], 0.08),
  cylinder(CRUMB, 0.1, 0.035, [x, y + 0.08, z]),
  cylinder(CRUMB, 0.095, 0.05, [x, y + 0.115, z], 0.035),
]

const donut = (x: number, y: number, z: number): Mesh[] => [
  cylinder(CRUST, 0.095, 0.035, [x, y, z]),
  cylinder(PINK, 0.09, 0.025, [x, y + 0.035, z], 0.07),
  cylinder(CRUMB, 0.028, 0.004, [x, y + 0.06, z]),
]

/** A flat box tied with a ribbon. */
const parcel = (x: number, y: number, z: number): Mesh[] => [
  box(PINK, [0.4, 0.14, 0.32], [x, y, z]),
  box(PINK_DARK, [0.43, 0.035, 0.35], [x, y + 0.12, z]),
  box(ICING, [0.06, 0.012, 0.36], [x, y + 0.152, z]),
  box(ICING, [0.44, 0.012, 0.06], [x, y + 0.153, z]),
  ...[-1, 1].map((side) => turned(box(ICING, [0.11, 0.03, 0.06], [x + side * 0.05, y + 0.17, z]), { z: side * 0.45 })),
]

/** Where the work is done: flour and a rolling pin, a tray of iced croissants and boxes waiting. */
const bakeryTable: PropBuilder = ({ w }) => ({
  object: solid(
    ...[-1, 1].flatMap((x) => [-0.27, 0.27].map((z) => box(COCOA, [0.1, 0.56, 0.1], [x * (w / 2 - 0.14), 0, z]))),
    box(TERRACOTTA, [w * 0.86, 0.06, 0.56], [0, 0.18, 0]),
    box(WOOD, [w * 0.97, 0.1, 0.8], [0, 0.54, 0]),
    // Flour, a little heap of it, and the pin.
    cylinder(ICING, 0.25, 0.006, [-0.62, 0.64, 0.08]),
    cylinder(ICING, 0.09, 0.07, [-0.76, 0.64, -0.14], 0.01),
    turned(cylinder('#d9a066', 0.055, 0.34, [-0.43, 0.7, 0.14]), { z: Math.PI / 2 }),
    turned(cylinder(COCOA, 0.025, 0.48, [-0.36, 0.7, 0.14]), { z: Math.PI / 2 }),
    box(STEEL, [0.66, 0.025, 0.56], [0.08, 0.64, 0.02]),
    ...[-0.14, 0.18].flatMap((z) => [-0.08, 0.24].flatMap((x) => croissant(x, 0.665, z))),
    // Flat boxes waiting to be filled; the top one is tied already.
    ...[0, 1].flatMap((i) => [
      box(i ? PINK_DARK : PINK, [0.4, 0.08, 0.34], [0.69 + i * 0.03, 0.64 + i * 0.08, -0.1]),
      box(PINK, [0.42, 0.02, 0.36], [0.69 + i * 0.03, 0.7 + i * 0.08, -0.1]),
    ]),
    ...parcel(0.69, 0.8, -0.1),
  ),
})

/** One side of the glass front, with what is for sale behind it. `side` is 1 or -1. */
const window = (w: number, side: number): Mesh[] => [
  box(GLASS, [w * 0.82, 0.34, 0.02], [0, 0.16, side * 0.33]),
  box(WOOD, [w * 0.82, 0.025, 0.07], [0, 0.2, side * 0.355]),
  ...[-0.65, -0.39, -0.13, 0.13, 0.39, 0.65].flatMap((x, i) => [
    cylinder(i % 2 ? PINK : CRUMB, 0.05, 0.09, [x, 0.225, side * 0.36], i % 2 ? 0.03 : 0.085),
    cylinder(i % 2 ? CRUST : CRUMB, 0.06, 0.04, [x, 0.315, side * 0.36], 0.025),
  ]),
  turned(box(ICING, [0.025, 0.24, 0.006], [w * 0.04, 0.24, side * 0.345]), { z: -0.5 }),
  turned(box(ICING, [0.012, 0.18, 0.006], [w * 0.09, 0.27, side * 0.345]), { z: -0.5 }),
]

/** Both sides look the same, so a customer may stand on either. */
const bakeryCounter: PropBuilder = ({ w }) => ({
  object: solid(
    box(TERRACOTTA, [w * 0.94, 0.56, 0.64]),
    box(TERRACOTTA_DARK, [w * 0.96, 0.08, 0.7]),
    ...[-1, 1].flatMap((side) => window(w, side)),
    box(CREAM, [w * 0.98, 0.09, 0.72], [0, 0.56, 0]),
    ...parcel(-0.38, 0.65, 0),
    // The bell: ring for your box.
    cylinder(COCOA, 0.15, 0.025, [0.46, 0.65, 0]),
    cylinder(STEEL, 0.12, 0.06, [0.46, 0.675, 0], 0.1),
    cylinder(STEEL, 0.1, 0.05, [0.46, 0.735, 0], 0.035),
    cylinder(SUNNY, 0.035, 0.04, [0.46, 0.785, 0]),
  ),
})

/** A disc that faces the front, for round openings and drawings. */
const disc = (color: string, radius: number, x: number, y: number, z: number): Mesh =>
  turned(cylinder(color, radius, 0.02, [x, y, z]), { x: Math.PI / 2 })

/** A brick dome with a fire inside and a chimney at the back. */
const oven: PropBuilder = ({ w }) => {
  const bricks = [0.08, 0.24, 0.4].flatMap((y, row) =>
    [-0.78, -0.56, 0.56, 0.78].map((x, i) => box((i + row) % 2 ? '#c96f4c' : '#9c452b', [0.19, 0.11, 0.02], [x, y, 0.38])),
  )
  // Bricks laid over the dome: `lean` is how far round from the top they sit.
  const roof = [-0.2, 0.25, 0.7, 1.15].flatMap((lean, row) =>
    [-0.66, -0.22, 0.22, 0.66].map((x, i) =>
      turned(
        box((i + row) % 2 ? '#c96f4c' : TERRACOTTA_DARK, [0.3, 0.012, 0.13], [x + (row % 2) * 0.1 - 0.05, 0.56 + Math.cos(lean) * 0.378, Math.sin(lean) * 0.378]),
        { x: lean },
      ),
    ),
  )
  return {
    object: solid(
      box(BRICK, [w * 0.94, 0.56, 0.76]),
      turned(cylinder(BRICK, 0.38, w * 0.94, [w * 0.47, 0.56, 0]), { z: Math.PI / 2 }),
      ...roof,
      ...bricks,
      // The mouth: a cream arch, the dark inside, then the fire.
      box(CREAM, [0.84, 0.5, 0.04], [0, 0.12, 0.38]),
      disc(CREAM, 0.42, 0, 0.62, 0.38),
      box('#43261c', [0.68, 0.48, 0.02], [0, 0.14, 0.41]),
      disc('#43261c', 0.34, 0, 0.62, 0.4),
      disc('#ff8a2a', 0.22, 0, 0.3, 0.42),
      ...[-0.19, 0.02, 0.18].map((x, i) => cylinder('#ffb33c', 0.09, 0.22 + (i % 2) * 0.14, [x, 0.16, 0.41], 0.005)),
      disc('#ffe27a', 0.11, 0, 0.25, 0.47),
      box(WOOD, [1.0, 0.07, 0.14], [0, 0.1, 0.42]),
      box(BRICK, [0.3, 0.62, 0.28], [0.5, 0.74, -0.2]),
      box(CREAM, [0.38, 0.08, 0.36], [0.5, 1.36, -0.2]),
      box(COCOA, [0.2, 0.02, 0.18], [0.5, 1.44, -0.2]),
    ),
  }
}

/** Three trays, each further back than the one below, so the camera sees them all. */
const coolingRack: PropBuilder = () => {
  const tray = (y: number, z: number, treat: (x: number, y: number, z: number) => Mesh[]) => [
    box(STEEL, [0.82, 0.035, 0.34], [0, y, z]),
    ...[-0.25, 0, 0.25].flatMap((x) => treat(x, y + 0.035, z)),
  ]
  return {
    object: solid(
      ...[-0.42, 0.42].flatMap((x) => [
        box(COCOA, [0.05, 1.2, 0.05], [x, 0, -0.34]),
        box(COCOA, [0.05, 0.3, 0.05], [x, 0, 0.34]),
        turned(box(COCOA, [0.04, 1.12, 0.04], [x, 0.26, 0.34]), { x: -0.66 }),
      ]),
      box(COCOA, [0.88, 0.05, 0.05], [0, 1.18, -0.34]),
      ...tray(0.26, 0.26, donut),
      ...tray(0.66, -0.01, muffin),
      ...tray(1.04, -0.26, croissant),
    ),
  }
}

/** A standing chalkboard with a croissant drawn on it. */
const bakerySign: PropBuilder = () => {
  const LEAN = -0.28
  // Everything is placed on the leaning board: `up` along it, `out` in front of it.
  const onBoard = (part: Mesh, x: number, up: number, out: number, roll = 0) => {
    const [cos, sin] = [Math.cos(LEAN), Math.sin(LEAN)]
    part.position.set(x, 0.1 + up * cos - out * sin, 0.14 + up * sin + out * cos)
    return turned(part, { x: LEAN + part.rotation.x, z: roll })
  }
  const drawn = [
    [-0.215, 0.29, 0.035],
    [-0.16, 0.39, 0.072],
    [0, 0.45, 0.11],
    [0.16, 0.39, 0.072],
    [0.215, 0.29, 0.035],
  ].map(([x, up, r], i) => onBoard(disc(CRUST, r, 0, 0, 0), x, up, 0.04 + (i === 2 ? 0.006 : 0)))
  return {
    object: solid(
      onBoard(box(WOOD, [0.74, 0.86, 0.05]), 0, 0, 0),
      onBoard(box(CHALK, [0.62, 0.7, 0.02]), 0, 0.08, 0.03),
      ...drawn,
      ...[-0.09, 0.09].map((x) => onBoard(box(CRUMB, [0.02, 0.11, 0.006]), x, 0.45, 0.068, x * 3)),
      onBoard(box(ICING, [0.4, 0.035, 0.006]), 0, 0.2, 0.045),
      onBoard(box(PINK, [0.26, 0.03, 0.006]), 0, 0.13, 0.045),
      ...[-0.3, 0.3].map((x) => turned(box(COCOA, [0.06, 0.82, 0.04], [x, 0.01, -0.24]), { x: 0.3 })),
      ...[-0.3, 0.3].map((x) => box(COCOA, [0.07, 0.12, 0.07], [x, 0, 0.15])),
    ),
  }
}

/** A big glass jar on a little table. The lemonade in it sinks as it is poured. */
const lemonadeStand: PropBuilder = () => {
  const [x, z] = [-0.12, -0.06]
  const juice = [0, 1, 2, 3, 4, 5].map((i) => cylinder(i % 2 ? LEMON : '#f2d24a', 0.24, 0.085, [x, 0.66 + i * 0.085, z]))
  const still = [
    box(WOOD, [0.9, 0.5, 0.66]),
    box(CREAM, [0.96, 0.07, 0.76], [0, 0.5, 0]),
    ...[-0.3, 0, 0.3].map((at, i) => box(i % 2 ? CREAM : LEMON, [0.3, 0.34, 0.02], [at, 0.08, 0.34])),
    // The glass: a foot, thin edges, a rim and a lid.
    cylinder(GLASS, 0.27, 0.09, [x, 0.57, z]),
    ...[0.6, 2.3, 4, 5.5].map((a) => box(GLASS, [0.025, 0.54, 0.025], [x + Math.sin(a) * 0.25, 0.66, z + Math.cos(a) * 0.25])),
    cylinder(GLASS, 0.275, 0.03, [x, 1.18, z]),
    cylinder(TERRACOTTA, 0.22, 0.06, [x, 1.21, z], 0.14),
    ball(TERRACOTTA_DARK, 0.05, [x, 1.3, z]),
    box(STEEL, [0.07, 0.06, 0.14], [x, 0.66, z + 0.3]),
    box(COCOA, [0.04, 0.09, 0.04], [x, 0.71, z + 0.34]),
    ...[0.57, 0.64].map((y) => cylinder(ICING, 0.06, 0.12, [0.3, y, -0.14], 0.08)),
    cylinder(ICING, 0.06, 0.12, [x, 0.57, z + 0.35], 0.08),
    ball(LEMON, 0.09, [0.28, 0.64, 0.2], 0.8),
    ball(LEMON, 0.085, [0.4, 0.64, 0.06], 0.8),
    cylinder(SUNNY, 0.085, 0.02, [0.12, 0.57, 0.27]),
    cylinder('#fff3a8', 0.065, 0.006, [0.12, 0.59, 0.27]),
  ]
  const { object, show } = fuseParts(still, { juice })
  return { object, update: ({ stock }) => show({ juice: stock.lemonade ?? 0 }) }
}

/** A round-cornered fridge with two shelves of bottles. */
const sodaFridge: PropBuilder = () => {
  const bottles = [0.66, 0.2].flatMap((y) =>
    [-0.19, 0, 0.19].map((x, i) => [
      cylinder(i === 1 ? '#f08a2c' : SODA, 0.07, 0.22, [x, y, 0.29]),
      cylinder(i === 1 ? '#f08a2c' : SODA, 0.07, 0.07, [x, y + 0.22, 0.29], 0.025),
      cylinder(ICING, 0.033, 0.045, [x, y + 0.29, 0.29]),
      cylinder(CREAM, 0.074, 0.07, [x, y + 0.07, 0.29]),
    ]),
  )
  const still = [
    box(MINT, [0.8, 1.14, 0.48], [0, 0.04, -0.04]),
    box(MINT, [0.64, 1.14, 0.64], [0, 0.04, -0.04]),
    ...[-0.32, 0.32].flatMap((x) => [-0.28, 0.2].map((z) => cylinder(MINT, 0.08, 1.14, [x, 0.04, z]))),
    box(ICING, [0.66, 0.08, 0.5], [0, 1.18, -0.04]),
    ...[-0.28, 0.28].map((x) => box(COCOA, [0.1, 0.05, 0.4], [x, 0, -0.04])),
    box(GLASS, [0.64, 0.96, 0.02], [0, 0.14, 0.29]),
    ...[0.15, 0.61, 1.07].map((y) => box(STEEL, [0.64, 0.045, 0.12], [0, y, 0.33])),
    ...[-0.34, 0.34].map((x) => box(ICING, [0.045, 1.0, 0.1], [x, 0.13, 0.32])),
    box(STEEL, [0.035, 0.36, 0.05], [0.34, 0.48, 0.39]),
  ]
  // One bottle is four parts, so each drink left shows four more.
  const { object, show } = fuseParts(still, { bottles: bottles.flat() })
  return { object, update: ({ stock }) => show({ bottles: (stock.soda ?? 0) * 4 }) }
}

export const bakeryProps: Record<string, PropBuilder> = {
  bakeryTable,
  bakeryCounter,
  oven,
  coolingRack,
  bakerySign,
  lemonadeStand,
  sodaFridge,
}
