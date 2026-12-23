/** The frames of the fancier beds. The head is toward -z, and the mattress top is the same in each. */
import { ball, box, cylinder } from '../../../engines/business-sim'
import type { Mesh } from 'three'
import { BRASS, CHERRY, IRON, LINEN, TIMBER, TIMBER_DARK, WHITE, oval, sparkle, turned } from './palette'

export interface BedShape {
  /** Everything that stays put. */
  frame(main: string, trim: string): Mesh[]
  /** The cover and pillow of a made bed. */
  made(main: string, trim: string): Mesh[]
}

export const cover = (main: string, trim: string): Mesh[] => [
  box(main, [0.82, 0.12, 1.1], [0, 0.42, 0.32]),
  box(trim, [0.84, 0.13, 0.12], [0, 0.42, -0.2]),
  box(LINEN, [0.56, 0.14, 0.3], [0, 0.44, -0.6]),
]

export const mattress = (): Mesh => box(LINEN, [0.84, 0.16, 1.76], [0, 0.28, 0])

const corners = [-1, 1].flatMap((x) => [-1, 1].map((z) => [x, z] as const))

/** Four posts, a frill and curtains at the head end only. */
export const canopy: BedShape = {
  frame: (main, trim) => [
    box(trim, [0.94, 0.28, 1.9]),
    mattress(),
    ...corners.map(([x, z]) => box(trim, [0.08, z < 0 ? 1.4 : 0.7, 0.08], [x * 0.45, 0, z * 0.91])),
    ...corners.filter(([, z]) => z > 0).map(([x]) => ball(main, 0.09, [x * 0.45, 0.74, 0.91])),
    box(trim, [0.94, 0.56, 0.06], [0, 0.28, -0.95]),
    box(main, [1.06, 0.14, 0.36], [0, 1.4, -0.8]),
    ...[-0.4, -0.2, 0, 0.2, 0.4].map((x) => ball(main, 0.11, [x, 1.4, -0.63], 0.9)),
    ...[-1, 1].map((x) => box(main, [0.2, 0.94, 0.12], [x * 0.38, 0.46, -0.86])),
    ...[-1, 1].map((x) => box(BRASS, [0.22, 0.07, 0.14], [x * 0.38, 0.8, -0.86])),
    ball(BRASS, 0.11, [0, 1.64, -0.8]),
    ...[-0.14, 0.14].map((x) => ball(BRASS, 0.07, [x, 1.59, -0.8])),
  ],
  made: (main, trim) => [...cover(main, trim), ...[0.05, 0.42, 0.72].map((z, i) => ball(trim, 0.07, [i % 2 ? 0.2 : -0.16, 0.54, z], 0.3))],
}

/** A wheel lying across the car. */
const wheel = (x: number, z: number) => {
  const tyre = cylinder(IRON, 0.2, 0.14, [x + 0.07, 0.2, z])
  const hub = cylinder(LINEN, 0.08, 0.16, [x + 0.08, 0.2, z])
  tyre.rotation.z = hub.rotation.z = Math.PI / 2
  return [tyre, hub]
}

export const car: BedShape = {
  frame: (main, trim) => [
    box(main, [0.92, 0.3, 1.76], [0, 0.06, 0]),
    mattress(),
    ...[-1, 1].map((x) => box(main, [0.08, 0.16, 1.3], [x * 0.45, 0.32, -0.06])),
    // The bonnet, with a stripe and two headlights.
    box(main, [0.86, 0.2, 0.3], [0, 0.3, 0.84]),
    box(WHITE, [0.2, 0.02, 0.31], [0, 0.5, 0.84]),
    ...[-0.29, 0.29].map((x) => ball('#fff3a0', 0.11, [x, 0.38, 0.99])),
    box(IRON, [0.4, 0.08, 0.05], [0, 0.14, 1.0]),
    // The tail, with a wing to race with.
    box(main, [0.92, 0.44, 0.16], [0, 0.2, -0.9]),
    ...[-0.3, 0.3].map((x) => box(IRON, [0.07, 0.24, 0.1], [x, 0.6, -0.92])),
    box(trim, [1.14, 0.07, 0.28], [0, 0.82, -0.92]),
    ...[-0.57, 0.57].map((x) => box(main, [0.06, 0.17, 0.3], [x, 0.78, -0.92])),
    ...[-0.5, 0.5].flatMap((x) => [...wheel(x, -0.55), ...wheel(x, 0.6)]),
  ],
  made: (main, trim) => [
    ...cover(main, trim),
    box(WHITE, [0.2, 0.01, 1.1], [0, 0.541, 0.32]),
    oval(trim, 0.2, 0.2, 0.012, [0, 0.548, 0.36]),
    box(IRON, [0.05, 0.012, 0.22], [0.01, 0.558, 0.36]),
  ],
}

const PUFFS = [
  [-0.4, -0.55, 0.2], [-0.42, -0.14, 0.23], [-0.4, 0.3, 0.2], [-0.38, 0.72, 0.24], [0.4, -0.55, 0.23],
  [0.42, -0.14, 0.2], [0.4, 0.3, 0.24], [0.38, 0.72, 0.2], [0, 0.84, 0.22],
] as const

/** Soft puffs all round, and a sleepy moon among the stars. */
export const cloud: BedShape = {
  frame: (_main, trim) => [
    box(WHITE, [0.8, 0.28, 1.7]),
    mattress(),
    ...PUFFS.map(([x, z, r]) => ball(WHITE, r, [x, 0.2, z], 0.85)),
    ball(WHITE, 0.3, [0, 0.66, -0.81]),
    ball(WHITE, 0.26, [-0.35, 0.52, -0.83]),
    ball(WHITE, 0.25, [0.35, 0.5, -0.83]),
    ...sparkle(-0.42, 1.18, -0.92, 0.22, trim),
    ...sparkle(0.45, 1.0, -0.92, 0.16, trim),
    ball(trim, 0.14, [0.1, 0.78, -0.55]),
    ball(WHITE, 0.12, [0.17, 0.83, -0.47]),
  ],
  made: (main, trim) => [...cover(main, trim), ...[[-0.18, 0.1], [0.2, 0.42], [-0.12, 0.72]].map(([x, z]) => oval(WHITE, 0.14, 0.1, 0.012, [x, 0.54, z]))],
}

/** A boat with a pointed bow, a little bunk deck at the head, a mast and a sail. */
export const ship: BedShape = {
  frame: (main, trim) => [
    box(main, [0.96, 0.4, 1.6], [0, 0, -0.14]),
    turned(box(main, [0.66, 0.38, 0.66], [0, 0, 0.6]), Math.PI / 4),
    box(TIMBER, [1.02, 0.07, 0.08], [0, 0.34, -0.9]),
    ...[-1, 1].map((x) => box(TIMBER, [0.08, 0.09, 1.56], [x * 0.47, 0.38, -0.14])),
    ...[-1, 1].map((x) => turned(box(TIMBER, [0.08, 0.09, 0.66], [x * 0.24, 0.38, 0.84]), -x * (Math.PI / 4))),
    mattress(),
    ...[-0.5, 0, 0.5].flatMap((z) => [-1, 1].map((x) => ball(BRASS, 0.08, [x * 0.5, 0.24, z]))),
    // The top bunk, behind the pillow.
    ...[-1, 1].map((x) => box(TIMBER_DARK, [0.09, 1.0, 0.09], [x * 0.44, 0, -0.9])),
    box(TIMBER, [0.98, 0.08, 0.28], [0, 0.92, -0.92]),
    box(LINEN, [0.62, 0.08, 0.22], [-0.08, 1.0, -0.92]),
    box(trim, [0.3, 0.1, 0.23], [0.2, 1.0, -0.92]),
    ...[0.2, 0.42, 0.64].map((y) => box(TIMBER_DARK, [0.24, 0.05, 0.05], [0.24, y, -0.83])),
    box(TIMBER_DARK, [0.07, 0.8, 0.07], [-0.4, 1.0, -0.96]),
    box(WHITE, [0.46, 0.4, 0.03], [-0.16, 1.22, -0.95]),
    box(trim, [0.46, 0.09, 0.035], [-0.16, 1.37, -0.945]),
    box(trim, [0.24, 0.13, 0.03], [-0.3, 1.66, -0.96]),
  ],
  made: (main, trim) => [...cover(main, trim), ...[0.1, 0.42, 0.74].map((z) => box(WHITE, [0.83, 0.012, 0.1], [0, 0.535, z]))],
}

/** A great bloom behind the pillow, petals round the sides and leaves at the foot. */
export const flower: BedShape = {
  frame: (main, trim) => [
    box('#5aa65f', [0.84, 0.28, 1.76]),
    mattress(),
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => {
      const a = (i / 7) * Math.PI * 2 + Math.PI / 2
      return ball(i % 2 ? main : '#ffb3c4', 0.23, [Math.cos(a) * 0.36, 0.76 + Math.sin(a) * 0.36, -0.87])
    }),
    ball(trim, 0.23, [0, 0.76, -0.75]),
    ...[-0.07, 0.07].map((x) => ball(IRON, 0.028, [x, 0.82, -0.53])),
    box(CHERRY, [0.1, 0.03, 0.03], [0, 0.69, -0.53]),
    ...[-0.5, -0.05, 0.4].flatMap((z) => [-1, 1].map((x) => oval(main, 0.17, 0.24, 0.1, [x * 0.44, 0.16, z]))),
    ...[-1, 1].map((x) => turned(oval('#3f8f5b', 0.16, 0.32, 0.12, [x * 0.34, 0.14, 0.82]), x * 0.7)),
  ],
  made: (main, trim) => [
    ...cover(main, trim),
    ...[[-0.18, 0.12], [0.18, 0.46], [-0.14, 0.76]].flatMap(([x, z]) => [
      ...[0, 1, 2, 3, 4].map((i) => ball(WHITE, 0.055, [x + Math.cos(i * 1.26) * 0.08, 0.54, z + Math.sin(i * 1.26) * 0.08], 0.3)),
      ball(trim, 0.045, [x, 0.555, z], 0.4),
    ]),
  ],
}
