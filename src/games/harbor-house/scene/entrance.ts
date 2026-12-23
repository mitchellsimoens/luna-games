/** The front of the hotel: the covered patio, the spinning door, the valet's stand and the luggage cart. */
import type { Mesh } from 'three'
import { ball, box, cylinder, type PropBuilder } from '../../../engines/business-sim'
import { BRASS, CHERRY, IRON, LINEN, NAVY, SHINE, TEAL, TIMBER, TIMBER_DARK, WHITE, solid, turned } from './palette'

/** A run of red and white stripes, with a scalloped frill hanging from it. */
const awning = (length: number, deep: number, y: number, z: number): Mesh[] => {
  const count = Math.round(length / 0.4)
  const wide = length / count
  return Array.from({ length: count }, (_, i) => {
    const x = (i + 0.5) * wide - length / 2
    const color = i % 2 ? WHITE : CHERRY
    return [box(color, [wide, 0.07, deep], [x, y, z]), ball(color, wide / 2, [x, y, z + deep / 2 - 0.06], 0.55)]
  }).flat()
}

/** A striped edge along one side, narrow enough to see under. */
const sideEdge = (x: number, length: number, y: number): Mesh[] => {
  const count = Math.round(length / 0.35)
  const long = length / count
  return Array.from({ length: count }, (_, i) => box(i % 2 ? WHITE : CHERRY, [0.16, 0.069, long], [x, y, (i + 0.5) * long - length / 2]))
}

/** Posts and a striped rim over open air, so whoever is underneath stays in sight. */
const entranceCanopy: PropBuilder = ({ w, h }) => {
  const [x, z] = [w / 2 - 0.12, h / 2 - 0.12]
  return {
    object: solid(
      ...[-x, x].flatMap((px) =>
        [-z, z].flatMap((pz) => [
          cylinder(BRASS, 0.055, 1.42, [px, 0, pz]),
          cylinder(IRON, 0.11, 0.08, [px, 0, pz]),
          ball(BRASS, 0.09, [px, 1.52, pz]),
        ]),
      ),
      ...awning(w - 0.2, 0.26, 1.46, -z + 0.04),
      ...[-x, x].flatMap((px) => sideEdge(px, h - 0.3, 1.42)),
    ),
  }
}

/** One wing of the door: a brass frame with a few pale glints, so it reads as glass. */
const wing = (angle: number): Mesh[] => {
  const [dx, dz] = [Math.cos(angle), -Math.sin(angle)]
  const part = (color: string, size: [number, number, number], out: number, y: number) =>
    turned(box(color, size, [dx * out, y, dz * out]), angle)
  return [
    part(BRASS, [0.54, 0.07, 0.05], 0.3, 0.1),
    part(BRASS, [0.54, 0.07, 0.05], 0.3, 1.1),
    part(BRASS, [0.54, 0.04, 0.05], 0.3, 0.52),
    part(BRASS, [0.05, 1.06, 0.06], 0.56, 0.1),
    part(SHINE, [0.42, 0.14, 0.015], 0.3, 0.9),
    part('#bfe6f2', [0.2, 0.06, 0.015], 0.22, 0.74),
  ]
}

/** A round brass doorway with four glass wings, caught mid-turn. */
const spinningDoor: PropBuilder = () => {
  // Posts round the two sides, leaving the front and back open to walk through.
  const posts = [-0.6, 0, 0.6].flatMap((a) => [0, Math.PI].map((side) => [Math.cos(a + side) * 0.68, Math.sin(a + side) * 0.56] as const))
  const ring = Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2
    return turned(box(BRASS, [0.21, 0.13, 0.1], [Math.cos(a) * 0.68, 1.22, Math.sin(a) * 0.56]), Math.atan2(-Math.cos(a) * 0.56, -Math.sin(a) * 0.68))
  })
  return {
    object: solid(
      cylinder(CHERRY, 0.6, 0.02),
      ...posts.map(([x, z]) => cylinder(BRASS, 0.04, 1.24, [x, 0, z])),
      ...ring,
      ...[-1, 1].flatMap((side) => [
        box(TEAL, [0.24, 1.3, 0.24], [side * 0.86, 0, 0]),
        box(BRASS, [0.28, 0.1, 0.28], [side * 0.86, 1.3, 0]),
        ball('#ffe9a0', 0.1, [side * 0.86, 1.49, 0]),
      ]),
      cylinder(BRASS, 0.06, 1.34),
      ball(BRASS, 0.11, [0, 1.4, 0]),
      ...[0, 1, 2, 3].flatMap((i) => wing(0.5 + (i * Math.PI) / 2)),
    ),
  }
}

const key = (x: number, y: number, color: string): Mesh[] => [
  ball(color, 0.04, [x, y, 0.035 - 0.26]),
  box(BRASS, [0.022, 0.09, 0.02], [x, y - 0.11, -0.235]),
  box(BRASS, [0.04, 0.022, 0.02], [x + 0.022, y - 0.11, -0.235]),
]

/** A little desk with a board of car keys behind it. */
const valetStand: PropBuilder = () => ({
  object: solid(
    box(TIMBER, [0.66, 0.52, 0.36], [0, 0, 0.1]),
    box(NAVY, [0.56, 0.36, 0.03], [0, 0.08, 0.285]),
    box(BRASS, [0.74, 0.07, 0.44], [0, 0.52, 0.1]),
    ...[-0.34, 0.34].map((x) => box(TIMBER_DARK, [0.06, 1.3, 0.06], [x, 0, -0.3])),
    box(TIMBER_DARK, [0.7, 0.52, 0.04], [0, 0.72, -0.29]),
    box(CHERRY, [0.8, 0.1, 0.18], [0, 1.28, -0.27]),
    ...[-0.21, 0, 0.21].flatMap((x, i) => [
      ...key(x, 1.16, ['#e0453c', '#4aa8d8', '#ffd23f'][i]),
      ...key(x, 0.94, ['#6fb98f', '#b57bd6', '#f08a5d'][i]),
    ]),
    cylinder(BRASS, 0.07, 0.05, [0.2, 0.59, 0.14]),
    ball(BRASS, 0.055, [0.2, 0.66, 0.14]),
    box(LINEN, [0.22, 0.02, 0.18], [-0.12, 0.59, 0.14]),
  ),
})

const suitcase = (color: string, size: [number, number, number], x: number, y: number): Mesh[] => [
  box(color, size, [x, y, 0]),
  ...[-0.25, 0.25].map((d) => box(TIMBER_DARK, [0.05, size[1] + 0.006, size[2] + 0.006], [x + d * size[0], y, 0])),
  box(IRON, [0.14, 0.04, 0.04], [x, y + size[1], 0]),
]

/** A brass cart with a hoop over the top and suitcases stacked on its carpet. */
const luggageCart: PropBuilder = () => ({
  object: solid(
    ...[-0.34, 0.34].flatMap((x) => [-0.2, 0.2].map((z) => ball(IRON, 0.08, [x, 0.08, z]))),
    box(BRASS, [0.88, 0.07, 0.56], [0, 0.12, 0]),
    box(CHERRY, [0.8, 0.03, 0.48], [0, 0.19, 0]),
    ...[-0.4, 0.4].map((x) => cylinder(BRASS, 0.032, 1.04, [x, 0.19, 0])),
    ...[-1, 1].map((side) => {
      const slope = box(BRASS, [0.3, 0.05, 0.05], [side * 0.28, 1.25, 0])
      slope.rotation.z = -side * 0.5
      return slope
    }),
    box(BRASS, [0.32, 0.05, 0.05], [0, 1.31, 0]),
    ball(BRASS, 0.07, [0, 1.4, 0]),
    ...suitcase('#2f5f9e', [0.68, 0.24, 0.42], 0, 0.22),
    ...suitcase('#d98a3d', [0.54, 0.22, 0.36], -0.04, 0.46),
    ...suitcase('#e2725b', [0.36, 0.2, 0.3], 0.06, 0.68),
    ball('#ffd23f', 0.07, [0.14, 0.6, 0.2], 1),
  ),
})

export const entranceProps: Record<string, PropBuilder> = { entranceCanopy, spinningDoor, valetStand, luggageCart }
