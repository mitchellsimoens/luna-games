/** Things baked and boxed, small enough to stand on a table or a counter. */
import type { Mesh } from 'three'
import { box, cylinder } from '../../../engines/business-sim'
import { turned } from './paint'

export const CRUST = '#e0a04f'
export const CRUMB = '#a8663d'
export const ICING = '#fffdf8'
export const PINK = '#f59ab5'
export const PINK_DARK = '#e0708f'

/** A piece of a croissant lying flat: its middle, how long, and which way it points (0 is to the right). */
const roll = (color: string, x: number, y: number, z: number, length: number, way: number, from: number, to: number): Mesh => {
  const back = length / 2
  return turned(cylinder(color, from, length, [x - Math.cos(way) * back, y, z + Math.sin(way) * back], to), { y: way, z: -Math.PI / 2 })
}

/** A crescent in ridges, fat in the middle with the tips curled back, and a smile piped on top. */
export const croissant = (x: number, y: number, z: number): Mesh[] => [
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

export const muffin = (x: number, y: number, z: number): Mesh[] => [
  cylinder(PINK, 0.06, 0.08, [x, y, z], 0.08),
  cylinder(CRUMB, 0.1, 0.035, [x, y + 0.08, z]),
  cylinder(CRUMB, 0.095, 0.05, [x, y + 0.115, z], 0.035),
]

export const donut = (x: number, y: number, z: number): Mesh[] => [
  cylinder(CRUST, 0.095, 0.035, [x, y, z]),
  cylinder(PINK, 0.09, 0.025, [x, y + 0.035, z], 0.07),
  cylinder(CRUMB, 0.028, 0.004, [x, y + 0.06, z]),
]

/** A flat box tied with a ribbon. */
export const parcel = (x: number, y: number, z: number): Mesh[] => [
  box(PINK, [0.4, 0.14, 0.32], [x, y, z]),
  box(PINK_DARK, [0.43, 0.035, 0.35], [x, y + 0.12, z]),
  box(ICING, [0.06, 0.012, 0.36], [x, y + 0.152, z]),
  box(ICING, [0.44, 0.012, 0.06], [x, y + 0.153, z]),
  ...[-1, 1].map((side) => turned(box(ICING, [0.11, 0.03, 0.06], [x + side * 0.05, y + 0.17, z]), { z: side * 0.45 })),
]
