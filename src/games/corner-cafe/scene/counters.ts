/** The order counter and the pickup shelf, with whichever front she has chosen. */
import type { Mesh } from 'three'
import { ball, box, cylinder, fuseParts, type PropBuilder } from '../../../engines/business-sim'
import { chosen, turned } from './paint'
import { COCOA, CREAM, MINT, TERRACOTTA, WOOD, solid } from './palette'

/** Something flat on the front of a counter, facing the customers. */
const badge = (color: string, radius: number, x: number, y: number, z: number): Mesh =>
  turned(cylinder(color, radius, 0.02, [x, y, z]), { x: Math.PI / 2 })

/** Every `step` along the front, from one end to the other. */
const along = (width: number, step: number): number[] => {
  const n = Math.max(1, Math.floor(width / step))
  return Array.from({ length: n }, (_, i) => ((i + 0.5) / n - 0.5) * width)
}

/** `w` wide and `d` deep, from the floor to 0.6, ready for a top to be laid on it. */
type Front = (w: number, d: number, main: string, trim: string) => Mesh[]

const stripes: Front = (w, d, main, trim) => [
  box(trim, [w, 0.6, d]),
  ...along(w, 0.4).map((x) => box(main, [0.2, 0.6, d + 0.04], [x, 0, 0])),
  ...along(w, 0.2).map((x, i) => ball(i % 2 ? main : trim, 0.1, [x, 0.57, d / 2 + 0.03], 0.9)),
]

const planks: Front = (w, d, main, trim) => [
  box(COCOA, [w, 0.6, d]),
  ...[0.02, 0.17, 0.32, 0.47].map((y, i) => box(i % 2 ? trim : main, [w + 0.03, 0.12, d + 0.04], [0, y, 0])),
  ...along(w, 0.9).flatMap((x) => [0.08, 0.53].map((y) => badge(CREAM, 0.025, x, y, d / 2 + 0.035))),
  ...[-0.06, 0.06].map((x) => badge('#f2788f', 0.07, x, 0.32, d / 2 + 0.04)),
  turned(box('#f2788f', [0.1, 0.1, 0.02], [0, 0.22, d / 2 + 0.04]), { z: Math.PI / 4 }),
]

const brick: Front = (w, d, main, trim) => [
  box(trim, [w - 0.02, 0.6, d - 0.02]),
  ...[0.02, 0.17, 0.32, 0.47].flatMap((y, row) =>
    along(w, 0.34).map((x, i) => box((i + row) % 3 ? main : '#c96f4c', [w / Math.floor(w / 0.34) - 0.04, 0.12, d + 0.03], [x + (row % 2 ? 0.02 : -0.02), y, 0])),
  ),
]

const BANDS = ['#e4572e', '#f2a23c', '#ffd23f', '#6fb98f', '#4aa8d8']

const rainbow: Front = (w, d, main, trim) => [
  box(main, [w, 0.6, d]),
  // Steps, so that every colour shows from above.
  ...BANDS.map((color, i) => box(color, [w + 0.03, 0.08, d + 0.2 - i * 0.04], [0, 0.44 - (4 - i) * 0.085, 0])),
  // A cloud at each end.
  ...[-1, 1].flatMap((s) =>
    [[0, 0.14, 0.11], [-0.09, 0.09, 0.08], [0.09, 0.09, 0.08]].map(([x, y, r]) => ball(trim, r, [s * (w / 2 - 0.2) + x, y, d / 2 + 0.01], 0.9)),
  ),
]

const cupcake: Front = (w, d, main, cake) => [
  box(cake, [w, 0.6, d]),
  ...along(w, 0.16).map((x) => box(CREAM, [0.04, 0.42, d + 0.03], [x, 0, 0])),
  box(main, [w + 0.03, 0.14, d + 0.04], [0, 0.46, 0]),
  ...along(w, 0.19).map((x, i) => ball(main, 0.11, [x, 0.55 - (i % 3) * 0.035, d / 2 + 0.02], 1.1)),
  ...along(w, 0.3).map((x, i) => ball(i % 2 ? '#ffd23f' : '#6fc3c9', 0.035, [x, 0.56, d / 2 + 0.06])),
]

const fronts: Record<string, Front> = { stripes, planks, brick, rainbow, cupcake }

/** The camera looks down, so a new front brings a new top with it: what it looks like from above. */
const tops: Record<string, (main: string, trim: string) => string> = {
  stripes: (main) => main,
  planks: (_main, trim) => trim,
  brick: () => COCOA,
  rainbow: () => '#bfe3f5',
  cupcake: (main) => main,
}

/** Narrower than the plain top once there is something on the front to be seen. */
function topOf(paint: Parameters<PropBuilder>[1], w: number): Mesh {
  const { id, main, trim } = chosen(paint, TERRACOTTA, CREAM)
  return box(tops[id]?.(main, trim) ?? CREAM, [w, 0.08, id === 'classic' ? 0.84 : 0.72], [0, 0.6, 0])
}

/** The front chosen, or the plain box of today. */
function frontOf(paint: Parameters<PropBuilder>[1], w: number, d: number): Mesh[] {
  const { id, main, trim } = chosen(paint, TERRACOTTA, CREAM)
  return fronts[id]?.(w, d, main, trim) ?? [box(main, [w, 0.6, d])]
}

export const counter: PropBuilder = ({ w }, paint) => ({
  object: solid(
    ...frontOf(paint, w * 0.96, 0.7),
    topOf(paint, w),
    box(COCOA, [0.42, 0.3, 0.3], [w * 0.22, 0.68, 0]),
    box(MINT, [0.32, 0.18, 0.04], [w * 0.22, 0.76, -0.16]),
  ),
})

export const shelf: PropBuilder = ({ w }, paint) => {
  const cups = (color: string, z: number) => [-1, -0.35, 0.3, 0.95].map((x) => cylinder(color, 0.09, 0.2, [x, 0.68, z], 0.12))
  const coffee = cups('#fffdf8', -0.16)
  const cocoa = cups('#e6b18f', 0.18)
  // The plain one has always been wood.
  const plain = !paint || paint.option === 'classic'
  const front = plain ? [box(WOOD, [w * 0.97, 0.6, 0.66])] : frontOf(paint, w * 0.97, 0.66)
  const board = [...front, plain ? box(CREAM, [w, 0.08, 0.82], [0, 0.6, 0]) : topOf(paint, w)]
  const { object, show } = fuseParts(board, { coffee, cocoa })
  return { object, update: ({ stock }) => show({ coffee: stock.coffee ?? 0, cocoa: stock.cocoa ?? 0 }) }
}
