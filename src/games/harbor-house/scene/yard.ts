/**
 * The ground of each yard outside: paths, paving, hedges and what stands about. Each is one mesh, so a
 * whole yard costs one draw. A yard is measured in its own tiles, from its top left corner.
 */
import { Group, Mesh } from 'three'
import { ball, box, cylinder, type PropBuilder } from '../../../engines/business-sim'
import { canopyParts, cartParts, standParts } from './entrance'
import { benchParts, treeParts } from './garden'
import { chairParts } from './outdoors'
import { BRASS, CHERRY, IRON, LINEN, TEAL, TIMBER, WHITE, moved, oval, solid } from './palette'

const PAVING = ['#e9dcc0', '#ded0b2']
const HEDGE = '#3f8a4c'
const BLOOMS = ['#f2788f', '#ffd23f', '#ffffff', '#b57bd6']

/** Turns tile numbers into the yard's own measure, which has its middle at zero. */
const frame = (w: number, h: number) => ({ x: (tx: number) => tx - w / 2, z: (ty: number) => ty - h / 2 })

const slab = (color: string, x: number, z: number, wide: number, deep: number, high = 0.02): Mesh =>
  box(color, [wide, high, deep], [x, 0, z])

/** A clipped hedge between two points along one line, dotted with little flowers. */
const hedge = (x: number, z: number, wide: number, deep: number): Mesh[] => {
  const along = Math.max(wide, deep)
  const n = Math.max(1, Math.round(along / 0.4))
  return [
    box(HEDGE, [wide, 0.3, deep], [x, 0, z]),
    ...Array.from({ length: n }, (_, i) => {
      const at = (i + 0.5) * (along / n) - along / 2
      const [dx, dz] = wide >= deep ? [at, 0] : [0, at]
      return [
        ball(i % 2 ? HEDGE : '#4c9d58', 0.19, [x + dx, 0.32, z + dz], 0.8),
        ball(BLOOMS[i % 4], 0.05, [x + dx + 0.06, 0.45, z + dz + 0.08]),
      ]
    }).flat(),
  ]
}

const lamp = (x: number, z: number): Mesh[] => [
  cylinder(IRON, 0.11, 0.08, [x, 0, z]),
  cylinder(IRON, 0.04, 1.1, [x, 0, z]),
  ball('#ffe9a0', 0.13, [x, 1.2, z]),
  cylinder(IRON, 0.16, 0.08, [x, 1.3, z], 0.04),
]

const pot = (x: number, z: number, color: string): Mesh[] => [
  cylinder('#e2725b', 0.14, 0.24, [x, 0, z], 0.19),
  ball(HEDGE, 0.19, [x, 0.34, z], 0.8),
  ...[-0.09, 0.09].map((dx) => ball(color, 0.075, [x + dx, 0.45, z + 0.04])),
]

/** Stepping stones, two abreast. */
const path = (x: number, z: number, long: number): Mesh[] =>
  Array.from({ length: Math.round(long * 2) }, (_, i) =>
    [-0.47, 0.47].map((dx) => slab(PAVING[(i + (dx > 0 ? 1 : 0)) % 2], x + dx, z + i * 0.5 + 0.25, 0.86, 0.44, 0.025)),
  ).flat()

/** Eight across and seven deep: the front door at the top, the way to the drive at the bottom. */
const gardenYard: PropBuilder = ({ w, h }) => {
  const at = frame(w, h)
  return {
    object: solid(
      ...path(at.x(4), at.z(0), 7),
      // The front hedge with the doorway in it, and the hedge toward the drive.
      ...[0.3, 6.5].flatMap((row) => [...hedge(at.x(1.45), at.z(row), 2.9, 0.34), ...hedge(at.x(6.55), at.z(row), 2.9, 0.34)]),
      ...hedge(at.x(0.08), at.z(3.5), 0.22, 5.2),
      // The frame of the spinning door: a pillar with a lamp on each side, and the posts beside the wings.
      ...[-1, 1].flatMap((side) => [
        box(TEAL, [0.26, 1.3, 0.26], [side * 0.95, 0, at.z(0.5)]),
        box(BRASS, [0.32, 0.1, 0.32], [side * 0.95, 1.3, at.z(0.5)]),
        ball('#ffe9a0', 0.12, [side * 0.95, 1.52, at.z(0.5)]),
        cylinder(BRASS, 0.045, 1.2, [side * 0.74, 0, at.z(0.5)]),
      ]),
      ...moved(benchParts(2), at.x(1), at.z(1.45)),
      ...moved(treeParts(), at.x(0.55), at.z(5.5)),
      ...moved(treeParts(), at.x(7.45), at.z(5.5)),
      // Beside the path, where a post hides no flowers.
      ...lamp(at.x(3.1), at.z(5.6)),
      ...lamp(at.x(4.9), at.z(5.6)),
      // Little daisies in the grass.
      ...[[0.5, 3.2], [2.4, 1.6], [6.6, 3.4], [7.5, 2.6], [2.6, 5.8], [6.2, 1.5], [0.7, 4.1]].flatMap(([x, z], i) => [
        oval(BLOOMS[i % 4], 0.07, 0.07, 0.035, [at.x(x), 0, at.z(z)]),
        oval(BLOOMS[(i + 2) % 4], 0.05, 0.05, 0.03, [at.x(x) + 0.17, 0, at.z(z) + 0.1]),
      ]),
    ),
  }
}

/** Eleven across and four deep: the porch, its curb, and the road below. */
const driveYard: PropBuilder = ({ w, h }) => {
  const at = frame(w, h)
  return {
    object: solid(
      ...Array.from({ length: 16 }, (_, i) => slab(PAVING[(i + (i >> 3)) % 2], at.x((i % 8) + 0.5), at.z(1.5 + (i >> 3)), 0.98, 0.98)),
      // A red carpet from where guests get out to the gate.
      slab(CHERRY, at.x(4), at.z(1.9), 1.5, 1.8, 0.03),
      slab(CHERRY, at.x(5.5), at.z(2.5), 2.1, 0.8, 0.031),
      ...[3.3, 4.7].map((x) => slab(BRASS, at.x(x), at.z(1.6), 0.08, 1.2, 0.034)),
      // The curb, painted in stripes, and the middle line of the road.
      ...Array.from({ length: 22 }, (_, i) => box(i % 2 ? WHITE : '#d9b23f', [0.5, 0.07, 0.1], [at.x(i * 0.5 + 0.25), 0, at.z(3)])),
      ...Array.from({ length: 11 }, (_, i) => slab(LINEN, at.x(i + 0.5), at.z(3.9), 0.45, 0.07, 0.01)),
      ...hedge(at.x(0.08), at.z(2), 0.2, 1.9),
      ...pot(at.x(2.5), at.z(1.35), '#f2788f'),
      ...pot(at.x(5.5), at.z(1.35), '#ffd23f'),
      ...lamp(at.x(0.5), at.z(2.6)),
      // The roof the cars stop under, the valet's stand and the luggage cart.
      ...moved(canopyParts(5, 3), at.x(5.5), at.z(2.5)),
      ...moved(standParts(), at.x(7.5), at.z(1.5)),
      ...moved(cartParts(), at.x(1.5), at.z(1.5)),
      // Painted lines where a car pulls up.
      ...[3.04, 3.96].map((z) => box(WHITE, [0.96, 0.012, 0.06], [at.x(6.5), 0, at.z(z)])),
      ...[6.04, 6.96].map((x) => box(WHITE, [0.06, 0.013, 0.96], [at.x(x), 0, at.z(3.5)])),
    ),
  }
}

/** Eight across and eight deep, with the restaurant's wall on the left. */
const poolYard: PropBuilder = ({ w, h }) => {
  const at = frame(w, h)
  const object = solid(
      // Two loungers.
      ...[2.5, 4.5].flatMap((tx) => moved(chairParts(), at.x(tx), at.z(6))),
      ...Array.from({ length: 56 }, (_, i) =>
        slab((i + Math.floor(i / 7)) % 2 ? '#f3dfb4' : '#ebd3a2', at.x((i % 7) + 1.5), at.z(Math.floor(i / 7) + 0.5), 0.98, 0.98),
      ),
      ...hedge(at.x(4.5), at.z(0.14), 6.9, 0.26),
      ...hedge(at.x(4.5), at.z(7.86), 6.9, 0.26),
      ...hedge(at.x(7.84), at.z(4), 0.26, 7.4),
      // A rack of towels and a beach ball.
      box(TIMBER, [0.7, 0.5, 0.36], [at.x(6.3), 0, at.z(0.7)]),
      ...[-0.2, 0, 0.2].map((dx, i) => box([WHITE, TEAL, CHERRY][i], [0.18, 0.14, 0.34], [at.x(6.3) + dx, 0.5, at.z(0.7)])),
      ball(WHITE, 0.2, [at.x(1.6), 0.2, at.z(6.9)]),
      ...[CHERRY, '#4aa8d8', '#ffd23f'].map((c, i) => ball(c, 0.11, [at.x(1.6) + (i - 1) * 0.1, 0.3, at.z(6.9) + 0.07])),
      ...pot(at.x(1.4), at.z(0.6), '#b57bd6'),
      ...pot(at.x(7.3), at.z(7.3), '#f2788f'),
  )
  object.castShadow = false
  return { object }
}

/** Takes its tiles, so nobody walks through what a yard has drawn there, and draws nothing. */
const nothing: PropBuilder = () => {
  const unseen = new Mesh()
  unseen.visible = false
  return { object: new Group().add(unseen) }
}

export const yardProps: Record<string, PropBuilder> = { gardenYard, driveYard, poolYard, nothing }
