/** The rug in the front hall. With nothing chosen it is as it has always been. */
import type { Mesh } from 'three'
import { ball, box, type PropBuilder } from '../../../engines/business-sim'
import { BRASS, LINEN, NAVY, oval, solid } from './palette'

type Rug = (w: number, h: number, main: string, trim: string) => Mesh[]

/** An edge, a band and a middle, each lying a little higher than the last. */
const bands = (w: number, h: number, colors: readonly string[], step = 0.12): Mesh[] =>
  colors.map((color, i) => box(color, [w * (0.94 - i * step), 0.012 + i * 0.006, h * (0.94 - i * step)]))

const plain: Rug = (w, h, main, trim) => [...bands(w, h, [main, trim]), box(main, [w * 0.76, 0.024, h * 0.76])]

/** Round, with a daisy in the middle. */
const meadow: Rug = (w, h, main, trim) => [
  oval(main, w * 0.5, h / w, 0.014),
  oval(trim, w * 0.4, h / w, 0.02),
  oval(main, w * 0.33, h / w, 0.026),
  ...[0, 1, 2, 3, 4, 5].map((i) => ball(LINEN, 0.17, [Math.cos((i * Math.PI) / 3) * 0.27, 0.02, Math.sin((i * Math.PI) / 3) * 0.27], 0.12)),
  ball(trim, 0.16, [0, 0.03, 0], 0.2),
]

const rainbow: Rug = (w, h, main, trim) => bands(w, h, [main, '#f4a12f', trim, '#57b05f', '#4a9fe0', '#9a6fd0'], 0.13)

/** The corners of a five-pointed star one unit across, the first pointing to the back. */
const STAR = Array.from({ length: 10 }, (_, i) => {
  const [a, r] = [(i * Math.PI) / 5, i % 2 ? 0.45 : 1]
  return [Math.sin(a) * r, -Math.cos(a) * r] as const
})

/** Where a line across the star at `z` goes in and out of it. */
const crossings = (z: number): number[] =>
  STAR.flatMap(([x1, z1], i) => {
    const [x2, z2] = STAR[(i + 1) % STAR.length]
    return z1 <= z === z2 <= z ? [] : [x1 + ((z - z1) / (z2 - z1)) * (x2 - x1)]
  }).sort((a, b) => a - b)

/** A big star on a night-blue square, laid in thin strips. */
const star: Rug = (w, h, main, trim) => {
  const strips = 36
  const deep = (1 + Math.cos(Math.PI / 5)) / strips
  const slabs = Array.from({ length: strips }, (_, i) => -1 + (i + 0.5) * deep).flatMap((z) => {
    const at = crossings(z)
    return at.flatMap((from, j) =>
      j % 2 ? [] : [box(trim, [((at[j + 1] - from) * w) / 2.4, 0.03, (deep * h) / 2.4], [((from + at[j + 1]) * w) / 4.8, 0, ((z + 0.1) * h) / 2.4])],
    )
  })
  return [...bands(w, h, [trim, main], 0.08), ...slabs]
}

const shapes: Record<string, Rug> = { classic: plain, berry: plain, meadow, rainbow, star }

export const rug: PropBuilder = ({ w, h }, paint) => {
  const [main, trim = BRASS] = paint?.colors ?? [NAVY, BRASS]
  const parts = paint ? (shapes[paint.option] ?? plain)(w, h, main, trim) : [...bands(w, h, [NAVY, BRASS]), box('#3b5b90', [w * 0.76, 0.024, h * 0.76])]
  const object = solid(...parts)
  object.castShadow = false
  return { object }
}
