/** Rugs, flat on the floor. */
import type { Mesh } from 'three'
import { box, cylinder, type PropBuilder } from '../../../engines/business-sim'
import { chosen, turned } from './paint'
import { TERRACOTTA_DARK, solid } from './palette'

const ICING = '#fffdf8'

/** A flat disc; `layer` lifts it above the ones under it. */
const disc = (color: string, radius: number, layer: number, x = 0, z = 0): Mesh =>
  cylinder(color, radius, 0.012 + layer * 0.004, [x, 0, z])

const slab = (color: string, w: number, d: number, layer: number, x = 0, z = 0): Mesh =>
  box(color, [w, 0.012 + layer * 0.004, d], [x, 0, z])

type Rug = (w: number, h: number, main: string, trim: string) => Mesh[]

const classic: Rug = (w, h, main, trim) => [slab(main, w * 0.94, h * 0.94, 0), slab(trim, w * 0.86, h * 0.86, 1.5)]

const round: Rug = (w, _h, main, trim) => [0.48, 0.4, 0.3, 0.2, 0.1].map((r, i) => disc(i % 2 ? trim : main, r * w, i))

const picnic: Rug = (w, h, main, trim) => {
  const [cw, ch] = [(w * 0.86) / 6, (h * 0.86) / 6]
  return Array.from({ length: 36 }, (_, i) => {
    const [x, z] = [i % 6, Math.floor(i / 6)]
    const color = (x + z) % 2 ? trim : (x % 2 ? '#f0919a' : main)
    return slab(color, cw, ch, 1, (x - 2.5) * cw, (z - 2.5) * ch)
  }).concat([-1, 1].flatMap((s) => Array.from({ length: 12 }, (_, i) => slab(trim, 0.05, 0.14, 0, (i - 5.5) * cw * 0.5, s * h * 0.45))))
}

const flower: Rug = (w, _h, main, heart) => [
  ...Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2
    return disc(main, w * 0.18, i % 2, Math.cos(a) * w * 0.29, Math.sin(a) * w * 0.29)
  }),
  disc(ICING, w * 0.24, 2),
  disc(heart, w * 0.17, 3),
]

const BANDS = ['#e4572e', '#f2a23c', '#ffd23f', '#6fb98f', '#4aa8d8']

const rainbow: Rug = (w, h, main, trim) => [
  ...[...BANDS, main].map((color, i) => slab(color, w * 0.86, (h * 0.84) / 6, 1, 0, (i - 2.5) * ((h * 0.84) / 6))),
  ...[-1, 1].flatMap((s) => [-0.28, 0, 0.28].map((z) => disc(trim, w * 0.06, 3, s * w * 0.43, z * h))),
]

const heart: Rug = (w, _h, main, trim) => {
  const one = (color: string, size: number, layer: number): Mesh[] => [
    turned(slab(color, size, size, layer, 0, size * 0.1), { y: Math.PI / 4 }),
    ...[-1, 1].map((s) => disc(color, size / 2, layer, s * size * 0.354, -size * 0.254)),
  ]
  return [...one(main, w * 0.52, 0), ...one(trim, w * 0.34, 2), ...one(main, w * 0.16, 4)]
}

const shapes: Record<string, Rug> = { classic, round, picnic, flower, rainbow, heart }

export const rug: PropBuilder = ({ w, h }, paint) => {
  const { id, main, trim } = chosen(paint, TERRACOTTA_DARK, '#e6a07f')
  const object = solid(...(shapes[id] ?? classic)(w, h, main, trim))
  object.castShadow = false
  return { object }
}
