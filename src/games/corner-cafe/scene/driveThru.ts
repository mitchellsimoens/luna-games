import type { Mesh } from 'three'
import { ball, box, cylinder, type PropBuilder } from '../../../engines/business-sim'
import { COCOA, CREAM, LEAF, LEAF_LIGHT, MINT, ROAD, SUNNY, TERRACOTTA, WOOD, solid } from './palette'

/** The wall it stands on. */
const WALL = 0.69

const leaning = (part: Mesh, axis: 'x' | 'y' | 'z', by: number): Mesh => {
  part.rotation[axis] = by
  return part
}

/** A takeaway cup with a lid, a sleeve and a straw. `size` 1 is about a tile high. */
const bigCup = (x: number, y: number, z: number, size: number): Mesh[] => [
  cylinder('#fffdf8', 0.24 * size, 0.62 * size, [x, y, z], 0.32 * size),
  cylinder(TERRACOTTA, 0.285 * size, 0.24 * size, [x, y + 0.17 * size, z], 0.31 * size),
  cylinder(COCOA, 0.35 * size, 0.09 * size, [x, y + 0.62 * size, z]),
  leaning(cylinder(MINT, 0.05 * size, 0.42 * size, [x + 0.08 * size, y + 0.66 * size, z]), 'z', -0.25),
]

/** A hatch in the wall: a sill to hand drinks over, a till, and a short striped awning that leaves the car in view. */
const serviceWindow: PropBuilder = () => {
  const stripes = Array.from({ length: 7 }, (_, i) =>
    leaning(box(i % 2 ? '#fffdf8' : TERRACOTTA, [0.62, 0.05, 0.26], [0.3, WALL + 0.76, (i - 3) * 0.26]), 'z', -0.3),
  )
  return {
    object: solid(
      box(WOOD, [1.36, 0.08, 1.7], [0.08, WALL, 0]),
      box(CREAM, [1.2, 0.03, 1.5], [0.08, WALL + 0.08, 0]),
      ...[-0.8, 0.8].map((z) => box(WOOD, [0.12, 0.84, 0.12], [0.02, WALL, z])),
      box(WOOD, [0.16, 0.12, 1.86], [0.02, WALL + 0.8, 0]),
      ...stripes,
      box(MINT, [0.26, 0.16, 0.3], [-0.36, WALL + 0.1, -0.42]),
      box(COCOA, [0.06, 0.18, 0.26], [-0.3, WALL + 0.24, -0.42]),
      ...bigCup(0.2, WALL + 0.1, 0.45, 0.42),
    ),
  }
}

/** A flat arrow on the road, pointing up the map before it is turned. */
const arrow = (x: number, z: number, turn = 0): Mesh[] => {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
  const part = (dx: number, dz: number, w: number, d: number, lean: number) =>
    leaning(box('#fffdf8', [w, 0.012, d], [x + dx * cos + dz * sin, 0, z - dx * sin + dz * cos]), 'y', turn + lean)
  return [part(0, 0.12, 0.12, 0.5, 0), part(-0.11, -0.14, 0.11, 0.4, -0.7), part(0.11, -0.14, 0.11, 0.4, 0.7)]
}

/** The road goes on past the last tile, so that cars do not come from nowhere. */
const ROAD_BEYOND = 4

const bush = (x: number, z: number): Mesh[] => [
  ball(LEAF, 0.3, [x, 0.12, z], 0.9),
  ball(LEAF_LIGHT, 0.22, [x + 0.22, 0.12, z + 0.1]),
  ball('#f2788f', 0.06, [x - 0.06, 0.36, z + 0.12]),
  ball(SUNNY, 0.06, [x + 0.2, 0.32, z + 0.16]),
]

/** Paint on the road, kerbs, and flowers along it. The lane comes in at the bottom right and leaves at the top right. */
const driveway: PropBuilder = ({ w, h }) => {
  const [left, top] = [-w / 2, -h / 2]
  const beyond = [0.5, 12.5].map((z) => box(ROAD, [ROAD_BEYOND, 0.5, 1], [left + w + ROAD_BEYOND / 2, -0.5, top + z]))
  const kerb = (x: number, z: number, along: number, across: number) => box(CREAM, [along, 0.07, across], [left + x, -0.05, top + z])
  const paint = [
    ...[10.4, 6.5, 1.6].flatMap((z) => arrow(left + 0.5, top + z)),
    ...arrow(left + 3, top + 12.5, Math.PI / 2),
    ...arrow(left + 3, top + 0.5, -Math.PI / 2),
    box(SUNNY, [0.86, 0.012, 0.12], [left + 0.5, 0, top + 2.5]),
    box(SUNNY, [0.86, 0.012, 0.12], [left + 0.5, 0, top + 4.5]),
  ]
  const kerbs = [
    kerb(1.05, 6.5, 0.1, 11),
    kerb(5, 1.05, 7.9, 0.1),
    kerb(5, 11.95, 7.9, 0.1),
    kerb(4.5, 13.05, 9, 0.1),
    kerb(-0.05, 9.5, 0.1, 7),
  ]
  const object = solid(...beyond, ...paint, ...kerbs, ...[2.1, 4, 8.2, 10.4].flatMap((z, i) => bush(left + 1.6 + (i % 2) * 0.25, top + z)))
  return { object }
}

/** What there is to drink, on a tall board with a giant cup on top. It stands by the cars that wait. */
const roadMenu: PropBuilder = () => ({
  object: solid(
    ...[-0.5, 0.5].map((x) => box(COCOA, [0.1, 0.9, 0.1], [x, 0, 0])),
    box(SUNNY, [1.4, 0.96, 0.12], [0, 0.42, 0]),
    box('#3c4a44', [1.24, 0.8, 0.04], [0, 0.5, 0.06]),
    ...[0.98, 0.7].flatMap((y, i) => [
      cylinder(i ? '#e08f6a' : '#fffdf8', 0.08, 0.16, [-0.4, y, 0.12], 0.1),
      box(CREAM, [0.5, 0.05, 0.02], [0.06, y + 0.06, 0.09]),
      ball(SUNNY, 0.05, [0.46, y + 0.08, 0.1]),
    ]),
    box(TERRACOTTA, [1.5, 0.1, 0.3], [0, 1.38, 0]),
    ...bigCup(0, 1.46, 0, 0.9),
  ),
})

/** Stacks of cups and lids, ready for the window. */
const cupShelf: PropBuilder = ({ w }) => ({
  object: solid(
    box(WOOD, [w * 0.98, 0.56, 0.7]),
    ...Array.from({ length: w }, (_, i) => box(TERRACOTTA, [0.8, 0.36, 0.03], [i + 0.5 - w / 2, 0.1, 0.35])),
    box(CREAM, [w, 0.08, 0.82], [0, 0.56, 0]),
    ...Array.from({ length: w * 3 - 2 }, (_, i) => {
      const height = 0.24 + ((i * 7) % 4) * 0.08
      return cylinder(i % 3 === 1 ? MINT : '#fffdf8', 0.09, height, [0.35 - w / 2 + i * 0.33, 0.64, -0.12], 0.11)
    }),
    box('#d9a066', [0.34, 0.3, 0.24], [w / 2 - 0.4, 0.64, 0.05]),
    box('#c98d52', [0.28, 0.34, 0.2], [w / 2 - 0.42, 0.64, -0.2]),
  ),
})

/** A path of arrows that leads to the window. */
const runner: PropBuilder = ({ w, h }) => {
  const object = solid(
    box(SUNNY, [w * 0.98, 0.012, h * 0.7]),
    box(CREAM, [w * 0.95, 0.018, h * 0.56]),
    ...Array.from({ length: w }, (_, i) =>
      [-1, 1].map((side) => leaning(box(TERRACOTTA, [0.09, 0.024, 0.36], [i + 0.5 - w / 2, 0, side * 0.11]), 'y', side * -0.75)),
    ).flat(),
  )
  object.castShadow = false
  return { object }
}

export const driveThruProps: Record<string, PropBuilder> = { serviceWindow, driveway, roadMenu, cupShelf, runner }
