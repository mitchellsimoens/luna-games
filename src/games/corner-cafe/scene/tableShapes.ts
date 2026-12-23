/**
 * The tables and seats she can choose. Every one has a flat top 0.57 high and seats a third of the way
 * up, 0.98 to each side, so that cups, mess and whoever sits down fit all of them.
 */
import type { Mesh } from 'three'
import { ball, box, cylinder } from '../../../engines/business-sim'
import { turned } from './paint'
import { COCOA, CREAM, STEEL } from './palette'

const ICING = '#fffdf8'
const SIDES = [-1, 1]
const SPRINKLES = ['#ffd23f', '#6fc3c9', '#f48fb1', '#8d6bb0', '#fffdf8']

export type TableShape = (main: string, trim: string) => Mesh[]

/** The café table, as it has always been. */
const classic: TableShape = (main, trim) => [
  cylinder(COCOA, 0.07, 0.5),
  cylinder(trim, 0.42, 0.07, [0, 0.5, 0]),
  ...SIDES.flatMap((s) => [cylinder(COCOA, 0.05, 0.26, [s * 0.98, 0, 0]), cylinder(main, 0.24, 0.07, [s * 0.98, 0.26, 0])]),
]

/** Wooden slats on crossed legs, a checked cloth and two benches. */
const picnic: TableShape = (main, wood) => [
  ...[-0.34, -0.17, 0, 0.17, 0.34].map((z) => box(wood, [0.98, 0.06, 0.15], [0, 0.5, z])),
  ...[-0.3, 0.3].flatMap((z) => SIDES.map((s) => turned(box(COCOA, [0.08, 0.55, 0.07], [s * 0.3, 0, z]), { z: s * 0.3 }))),
  ...[-0.21, 0, 0.21].flatMap((x, i) =>
    [-0.21, 0, 0.21].map((z, j) => box((i + j) % 2 ? ICING : main, [0.21, 0.01, 0.21], [x, 0.56, z])),
  ),
  ...SIDES.flatMap((s) => [
    box(wood, [0.4, 0.07, 0.86], [s * 0.98, 0.26, 0]),
    ...[-0.3, 0.3].map((z) => box(COCOA, [0.3, 0.26, 0.08], [s * 0.98, 0, z])),
    box(main, [0.32, 0.012, 0.5], [s * 0.98, 0.33, 0]),
  ]),
]

/** A frilly round cloth, and chairs with hearts on their backs. */
const tea: TableShape = (main, trim) => [
  cylinder(trim, 0.26, 0.05),
  cylinder(ICING, 0.07, 0.5),
  cylinder(main, 0.5, 0.11, [0, 0.42, 0], 0.44),
  cylinder(ICING, 0.46, 0.04, [0, 0.53, 0]),
  ...Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2
    return ball(main, 0.1, [Math.cos(a) * 0.45, 0.44, Math.sin(a) * 0.45], 0.7)
  }),
  ...SIDES.flatMap((s) => [
    cylinder(trim, 0.06, 0.26, [s * 0.98, 0, 0]),
    cylinder(trim, 0.26, 0.07, [s * 0.98, 0.26, 0]),
    box(trim, [0.06, 0.4, 0.08], [s * 1.23, 0.3, 0]),
    ...[-0.08, 0.08].map((z) => ball(main, 0.11, [s * 1.23, 0.8, z])),
    turned(box(main, [0.08, 0.14, 0.14], [s * 1.23, 0.62, 0]), { x: Math.PI / 4 }),
  ]),
]

/** A red cap with white spots on a fat stalk, and little ones to sit on. */
const toadstool: TableShape = (main, stalk) => [
  cylinder(stalk, 0.22, 0.46, [0, 0, 0], 0.13),
  cylinder(stalk, 0.34, 0.03, [0, 0.4, 0]),
  cylinder(main, 0.55, 0.14, [0, 0.43, 0], 0.46),
  // Painted on the flat top, then a few on the slope.
  ...[0.3, 1.6, 2.7, 3.9, 5.2].map((a, i) =>
    cylinder(ICING, i % 2 ? 0.07 : 0.1, 0.004, [Math.cos(a) * 0.31, 0.566, Math.sin(a) * 0.31]),
  ),
  ...[0.9, 2.2, 4.6].map((a) => ball(ICING, 0.055, [Math.cos(a) * 0.5, 0.49, Math.sin(a) * 0.5])),
  ...SIDES.flatMap((s) => [
    cylinder(stalk, 0.11, 0.24, [s * 0.98, 0, 0], 0.08),
    cylinder(main, 0.29, 0.1, [s * 0.98, 0.23, 0], 0.2),
    cylinder(ICING, 0.06, 0.004, [s * 0.98 + 0.07, 0.327, -0.07]),
    ball(ICING, 0.04, [s * 0.98, 0.27, 0.26]),
  ]),
]

/** A rolled top on the back of a bench, lying from front to back. */
const roll = (color: string, x: number): Mesh => turned(cylinder(color, 0.08, 0.9, [x, 0.92, -0.45]), { x: Math.PI / 2 })

/** A shiny table between two tall padded benches. */
const booth: TableShape = (main, trim) => [
  cylinder(STEEL, 0.26, 0.04),
  cylinder(STEEL, 0.07, 0.5),
  box(STEEL, [0.96, 0.05, 0.84], [0, 0.49, 0]),
  box(trim, [0.9, 0.03, 0.78], [0, 0.54, 0]),
  ...SIDES.flatMap((s) => [
    box(COCOA, [0.44, 0.1, 0.86], [s * 1.04, 0, 0]),
    box(main, [0.46, 0.23, 0.9], [s * 1.02, 0.1, 0]),
    box(main, [0.14, 0.72, 0.9], [s * 1.26, 0.2, 0]),
    ...[-0.22, 0.22].map((z) => box(ICING, [0.16, 0.5, 0.06], [s * 1.26, 0.34, z])),
    roll(trim, s * 1.26),
  ]),
]

/** Everything is cake: an iced top, and seats like little cupcakes. */
const cupcake: TableShape = (main, cake) => [
  cylinder(cake, 0.2, 0.44, [0, 0, 0], 0.3),
  ...Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2
    return box(CREAM, [0.04, 0.4, 0.04], [Math.cos(a) * 0.25, 0.02, Math.sin(a) * 0.25])
  }),
  cylinder(main, 0.48, 0.13, [0, 0.44, 0]),
  ...Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2
    return ball(main, 0.1, [Math.cos(a) * 0.46, 0.47, Math.sin(a) * 0.46], 0.8)
  }),
  ...Array.from({ length: 10 }, (_, i) => {
    const a = i * 2.4
    const r = 0.22 + (i % 3) * 0.07
    return turned(box(SPRINKLES[i % 5], [0.08, 0.004, 0.025], [Math.cos(a) * r, 0.567, Math.sin(a) * r]), { y: a * 2 })
  }),
  ...SIDES.flatMap((s) => [
    cylinder(cake, 0.15, 0.22, [s * 0.98, 0, 0], 0.22),
    cylinder(main, 0.27, 0.07, [s * 0.98, 0.21, 0], 0.22),
    ball(main, 0.21, [s * 0.98, 0.27, 0], 0.3),
    ball('#e0453c', 0.07, [s * 1.22, 0.3, 0]),
  ]),
]

export const tableShapes: Record<string, TableShape> = { classic, picnic, tea, toadstool, booth, cupcake }
