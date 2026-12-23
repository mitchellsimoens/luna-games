/** The box counter: what is for sale behind glass, with a bell to ring. */
import type { Mesh } from 'three'
import { ball, box, cylinder, type PropBuilder } from '../../../engines/business-sim'
import { chosen, turned } from './paint'
import { COCOA, CREAM, STEEL, SUNNY, TERRACOTTA, TERRACOTTA_DARK, WOOD, solid } from './palette'
import { CRUMB, CRUST, ICING, PINK, parcel } from './treats'

const GLASS = '#cfe8ee'
const SIDES = [-1, 1]

/** One side of the glass front, with what is for sale behind it. `side` is 1 or -1. */
const window = (w: number, side: number): Mesh[] => [
  box(GLASS, [w * 0.66, 0.34, 0.02], [0, 0.16, side * 0.33]),
  box(WOOD, [w * 0.66, 0.025, 0.07], [0, 0.2, side * 0.355]),
  ...[-0.52, -0.31, -0.1, 0.1, 0.31, 0.52].flatMap((x, i) => [
    cylinder(i % 2 ? PINK : CRUMB, 0.05, 0.09, [x, 0.225, side * 0.36], i % 2 ? 0.03 : 0.085),
    cylinder(i % 2 ? CRUST : CRUMB, 0.06, 0.04, [x, 0.315, side * 0.36], 0.025),
  ]),
  turned(box(ICING, [0.025, 0.24, 0.006], [w * 0.04, 0.24, side * 0.345]), { z: -0.5 }),
  turned(box(ICING, [0.012, 0.18, 0.006], [w * 0.09, 0.27, side * 0.345]), { z: -0.5 }),
]

/** What goes round the glass: the body below the top, and anything standing at the ends. */
type Front = (w: number, main: string, trim: string) => Mesh[]

const classic: Front = (w, main) => [
  box(main, [w * 0.94, 0.56, 0.64]),
  box(TERRACOTTA_DARK, [w * 0.96, 0.08, 0.7]),
]

/** Both ends of the counter. */
const ends = (w: number, make: (x: number, s: number) => Mesh[]): Mesh[] => SIDES.flatMap((s) => make(s * (w / 2 - 0.13), s))

/** Stripes, and a big lollipop at each end. */
const candy: Front = (w, main, trim) => [
  box(main, [w * 0.94, 0.56, 0.64]),
  box(trim, [w * 0.96, 0.08, 0.7]),
  ...[-0.8, -0.4, 0.4, 0.8].flatMap((x) => SIDES.map((s) => box(trim, [0.16, 0.48, 0.02], [x * (w / 2) * 0.94, 0.08, s * 0.325]))),
  ...ends(w, (x) => [
    box(ICING, [0.04, 0.5, 0.04], [x, 0.65, 0]),
    turned(cylinder(main, 0.19, 0.07, [x, 1.3, -0.035]), { x: Math.PI / 2 }),
    turned(cylinder(trim, 0.12, 0.09, [x, 1.3, -0.045]), { x: Math.PI / 2 }),
    turned(cylinder(main, 0.05, 0.11, [x, 1.3, -0.055]), { x: Math.PI / 2 }),
  ]),
]

/** A pleated case with pink icing running down, and a little cake at each end. */
const cupcake: Front = (w, main, cream) => [
  box(cream, [w * 0.94, 0.56, 0.64]),
  ...Array.from({ length: 10 }, (_, i) => box(CRUST, [0.05, 0.5, 0.67], [((i + 0.5) / 10 - 0.5) * w * 0.92, 0, 0])),
  box(main, [w * 0.97, 0.1, 0.68], [0, 0.48, 0]),
  ...Array.from({ length: 9 }, (_, i) => ball(main, 0.09, [((i + 0.5) / 9 - 0.5) * w * 0.92, 0.48 - (i % 2) * 0.04, 0.33], 1.1)),
  ...ends(w, (x) => [
    cylinder(CRUST, 0.1, 0.15, [x, 0.65, 0], 0.14),
    ball(main, 0.16, [x, 0.84, 0], 0.7),
    ball(cream, 0.11, [x, 0.95, 0], 0.8),
    ball(main, 0.06, [x, 1.04, 0]),
    ball('#e0453c', 0.045, [x, 1.11, 0]),
  ]),
]

/** Iced like a biscuit house, with gumdrops and candy canes. */
const gingerbread: Front = (w, main, icing) => [
  box(main, [w * 0.94, 0.56, 0.64]),
  box(icing, [w * 0.96, 0.05, 0.7]),
  // Icing piped along the front edge of the top.
  ...Array.from({ length: 11 }, (_, i) => ball(icing, 0.075, [((i + 0.5) / 11 - 0.5) * w * 0.94, 0.63 - (i % 2) * 0.05, 0.36])),
  ...[-0.8, -0.45, 0.45, 0.8].map((x, i) => ball(['#e0453c', '#6fb98f', '#ffd23f', '#f48fb1'][i], 0.065, [x * (w / 2) * 0.9, 0.13, 0.33], 0.9)),
  ...ends(w, (x, s) => [
    ...[0, 1, 2, 3, 4].map((i) => cylinder(i % 2 ? icing : '#e0453c', 0.05, 0.1, [x, 0.65 + i * 0.1, 0])),
    ball('#e0453c', 0.05, [x, 1.15, 0]),
    ball(icing, 0.05, [x - s * 0.08, 1.19, 0]),
    ball('#e0453c', 0.05, [x - s * 0.15, 1.13, 0]),
  ]),
]

const fronts: Record<string, Front> = { classic, candy, cupcake, gingerbread }

/** The top is most of what the camera sees of it. */
const tops: Record<string, (main: string, trim: string) => string> = {
  classic: (_main, trim) => trim,
  candy: (main) => main,
  gingerbread: (main) => main,
}

/** Both sides have glass, so a customer may stand on either. */
export const bakeryCounter: PropBuilder = ({ w }, paint) => {
  const { id, main, trim } = chosen(paint, TERRACOTTA, CREAM)
  return {
    object: solid(
      ...(fronts[id] ?? classic)(w, main, trim),
      ...SIDES.flatMap((side) => window(w, side)),
      box(tops[id]?.(main, trim) ?? CREAM, [w * 0.98, 0.09, 0.72], [0, 0.56, 0]),
      ...parcel(-0.38, 0.65, 0),
      // The bell: ring for your box.
      cylinder(COCOA, 0.15, 0.025, [0.46, 0.65, 0]),
      cylinder(STEEL, 0.12, 0.06, [0.46, 0.675, 0], 0.1),
      cylinder(STEEL, 0.1, 0.05, [0.46, 0.735, 0], 0.035),
      cylinder(SUNNY, 0.035, 0.04, [0.46, 0.785, 0]),
    ),
  }
}
