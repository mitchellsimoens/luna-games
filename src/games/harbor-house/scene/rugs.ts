/** The rug in the front hall. With nothing chosen it is as it has always been. */
import type { Mesh } from 'three'
import { ball, box, type PropBuilder } from '../../../engines/business-sim'
import { LINEN, NAVY, BRASS, oval, solid, turned } from './palette'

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

/** A big star on a night-blue square. */
const star: Rug = (w, h, main, trim) => {
  const point = (i: number) => {
    const a = (i / 5) * Math.PI * 2
    // Three slabs, each shorter and narrower, make one point.
    return [0.22, 0.42, 0.6].map((far, j) =>
      turned(box(trim, [0.3 - j * 0.11, 0.028 + j * 0.001, 0.24], [Math.sin(a) * far * (w / 2), 0, -Math.cos(a) * far * (h / 2)]), -a),
    )
  }
  return [...bands(w, h, [trim, main], 0.08), oval(trim, 0.28, 1, 0.032), ...[0, 1, 2, 3, 4].flatMap(point)]
}

const shapes: Record<string, Rug> = { classic: plain, berry: plain, meadow, rainbow, star }

export const rug: PropBuilder = ({ w, h }, paint) => {
  const [main, trim = BRASS] = paint?.colors ?? [NAVY, BRASS]
  const parts = paint ? (shapes[paint.option] ?? plain)(w, h, main, trim) : [...bands(w, h, [NAVY, BRASS]), box('#3b5b90', [w * 0.76, 0.024, h * 0.76])]
  const object = solid(...parts)
  object.castShadow = false
  return { object }
}
