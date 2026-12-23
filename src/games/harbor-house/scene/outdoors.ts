/** Things outside the hotel: the pool and the garden here, the front entrance in `entrance`. */
import type { Mesh } from 'three'
import { ball, box, cylinder, fuseParts, type PropBuilder } from '../../../engines/business-sim'
import { entranceProps } from './entrance'
import { gardenProps } from './garden'
import { yardProps } from './yard'
import { BRASS, CHERRY, LINEN, SHINE, TEAL, TIMBER, TIMBER_DARK, WHITE, moved, oval, solid, sparkle, turned } from './palette'

const STONE = '#f1e6d0'
const POOL_WATER = '#4fc3e8'

/** The rim, the water and the ladder of a pool filling its tiles. */
const basin = (w: number, h: number) => {
  const [x, z] = [w / 2 - 0.1, h / 2 - 0.1]
  return [
    box(POOL_WATER, [w - 0.3, 0.05, h - 0.3]),
    ...[-z, z].map((edge) => box(STONE, [w - 0.04, 0.14, 0.24], [0, 0, edge])),
    ...[-x, x].map((edge) => box(STONE, [0.24, 0.141, h - 0.24], [edge, 0, 0])),
    ...[-h / 6, h / 6].map((lane) => box('#2f9fcb', [w - 1.4, 0.012, 0.07], [0, 0.05, lane])),
    // A ladder into the water.
    ...[-0.2, 0.2].flatMap((dx) => [
      cylinder(BRASS, 0.035, 0.46, [x - 0.55 + dx, 0, -z]),
      box(BRASS, [0.06, 0.05, 0.34], [x - 0.55 + dx, 0.44, -z + 0.14]),
    ]),
    ...[0.14, 0.26].map((y) => box(BRASS, [0.4, 0.035, 0.05], [x - 0.55, y, -z + 0.14])),
  ]
}

const glitter = (w: number, h: number) => [
  ...[[-0.34, -0.2], [-0.12, 0.22], [0.14, -0.24], [0.34, 0.16], [0.02, 0.04]].flatMap(([x, z]) => sparkle(x * w, 0.2, z * h, 0.2, WHITE)),
  ...[[-0.24, 0.02], [0.08, 0.26], [0.24, -0.08], [-0.02, -0.28], [0.38, -0.26]].map(([x, z]) =>
    box(SHINE, [0.34, 0.01, 0.045], [x * w, 0.056, z * h]),
  ),
  // A swim ring bobbing about.
  ...Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2
    return ball(i % 2 ? WHITE : CHERRY, 0.13, [-w * 0.26 + Math.cos(a) * 0.28, 0.13, h * 0.12 + Math.sin(a) * 0.28], 0.75)
  }),
]

const LEAVES = ['#d9822b', '#8a9a3b', '#b5532f', '#e9b949']
const leaves = (w: number, h: number) => [
  ...[[-0.3, -0.12], [0.3, 0.2], [-0.02, 0.14]].map(([x, z]) => oval('#55c2d2', 0.55, 0.3, 0.008, [x * w, 0.05, z * h])),
  ...Array.from({ length: 26 }, (_, i) => {
    // Scattered evenly but not in rows.
    const x = (((i * 0.618) % 1) - 0.5) * (w - 0.9)
    const z = (((i * 0.437 + 0.2) % 1) - 0.5) * (h - 0.8)
    const color = LEAVES[i % LEAVES.length]
    return [turned(oval(color, 0.17, 0.09, 0.03, [x, 0.06, z]), i * 1.3), turned(box(TIMBER_DARK, [0.3, 0.012, 0.018], [x, 0.09, z]), i * 1.3)]
  }).flat(),
]

/** An air mattress where a swimmer is drawn lying, at the east end. */
const mattress = (w: number) => {
  const x = w / 2 - 0.95
  return [
    box('#ff8fb3', [1.7, 0.3, 0.8], [x, 0.08, 0]),
    ...[-0.5, 0, 0.5].map((dx) => box('#ffd23f', [0.16, 0.31, 0.81], [x + dx, 0.08, 0])),
    box(WHITE, [0.3, 0.1, 0.6], [x - 0.68, 0.38, 0]),
  ]
}

const pool: PropBuilder = ({ w, h }) => {
  const { object, show } = fuseParts(basin(w, h), { clear: glitter(w, h), leaves: leaves(w, h), float: mattress(w) })
  let [untidy, swimming] = [false, false]
  const look = () => show({ clear: !untidy, leaves: untidy, float: swimming })
  look()
  object.castShadow = false
  return {
    object,
    update(state, _served, signs) {
      ;[untidy, swimming] = [signs?.untidy ?? false, state.slots[0] === 'inUse']
      look()
    },
  }
}

/** A wooden lounger with a striped towel. Its bed is low enough for a guest to lie on. */
export const chairParts = (): Mesh[] => [
    ...[-0.3, 0.3].flatMap((x) => [-0.68, 0.68].map((z) => box(TIMBER_DARK, [0.09, 0.24, 0.09], [x, 0, z]))),
    box(TIMBER, [0.74, 0.1, 1.66], [0, 0.22, 0]),
    box(LINEN, [0.64, 0.08, 1.56], [0, 0.32, 0]),
    box(TEAL, [0.66, 0.035, 1.0], [0, 0.39, 0.24]),
    ...[-0.02, 0.26, 0.54].map((z) => box(WHITE, [0.665, 0.04, 0.1], [0, 0.39, z])),
    box(TEAL, [0.66, 0.16, 0.04], [0, 0.24, 0.84]),
    box('#ffd23f', [0.5, 0.14, 0.3], [0, 0.38, -0.62]),
]

/** Rings of two colors, one above another, make a striped sunshade. */
const shade = (main: string, trim: string): Mesh[] => [
  cylinder(STONE, 0.22, 0.07),
  cylinder(LINEN, 0.035, 1.4),
  cylinder(main, 0.61, 0.1, [0, 1.22, 0], 0.45),
  cylinder(trim, 0.45, 0.11, [0, 1.32, 0], 0.27),
  cylinder(main, 0.27, 0.12, [0, 1.43, 0], 0.03),
  ball(BRASS, 0.06, [0, 1.59, 0]),
  ...Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2
    return ball(i % 2 ? trim : main, 0.09, [Math.cos(a) * 0.55, 1.22, Math.sin(a) * 0.55], 0.7)
  }),
]

/** One sunshade at each end of its tiles, as one mesh so that both cost one draw. */
const parasol: PropBuilder = ({ w }, paint) => {
  const [main, trim = WHITE] = paint?.colors ?? [CHERRY, WHITE]
  const object = solid(...[-1, 1].flatMap((side) => moved(shade(main, trim), (side * (w - 1)) / 2, 0)))
  object.castShadow = false
  return { object }
}

export const outdoorProps: Record<string, PropBuilder> = { pool, parasol, ...gardenProps, ...entranceProps, ...yardProps }
