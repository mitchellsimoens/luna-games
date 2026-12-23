/** The garden: a flower bed that grows, a fountain, a bench and a tree. */
import type { Mesh } from 'three'
import { ball, box, cylinder, fuseParts, type PropBuilder, type PropModel } from '../../../engines/business-sim'
import { BRASS, CHERRY, GREENS, IRON, SHINE, TIMBER, TIMBER_DARK, WATER, WHITE, oval, solid, sparkle, turned } from './palette'

type Grow = NonNullable<Parameters<NonNullable<PropModel['update']>>[2]>['grow']
type Stage = 'soil' | 'sprout' | 'bud' | 'bloom'

/** What to draw for a step and phase. With nothing said, it is simply a garden in flower. */
function stageOf(grow: Grow): Stage {
  if (!grow || grow.phase === 'bloom') return 'bloom'
  if (grow.step === 0) return grow.phase === 'need' ? 'soil' : 'sprout'
  return grow.phase === 'need' ? 'sprout' : 'bud'
}

/** Where the eight plants stand, in two rows. */
const spots = (w: number) =>
  Array.from({ length: 8 }, (_, i) => [((i % 4) - 1.5) * (w / 4 - 0.04) + (i < 4 ? -0.06 : 0.06), i < 4 ? -0.18 : 0.18] as const)

const bedding = (w: number): Mesh[] => [
  box('#7a5238', [w - 0.2, 0.14, 0.7]),
  ...[-0.39, 0.39].map((z) => box(TIMBER, [w - 0.04, 0.24, 0.1], [0, 0, z])),
  ...[-1, 1].map((x) => box(TIMBER, [0.1, 0.241, 0.7], [x * (w / 2 - 0.07), 0, 0])),
  ...spots(w).map(([x, z]) => oval('#5c3b28', 0.14, 0.11, 0.03, [x, 0.14, z])),
]

const sprout = (x: number, z: number) => [
  cylinder(GREENS, 0.022, 0.14, [x, 0.15, z]),
  ...[-1, 1].map((side) => turned(oval('#7ccf6a', 0.09, 0.045, 0.035, [x + side * 0.07, 0.27, z]), side * 0.4)),
]

const stalk = (x: number, z: number) => [
  cylinder(GREENS, 0.026, 0.32, [x, 0.15, z]),
  ...[-1, 1].map((side) => turned(oval('#5cb85c', 0.11, 0.05, 0.03, [x + side * 0.09, 0.26, z]), side * 0.5)),
]

const PETALS = ['#f2788f', '#ffd23f', '#b57bd6', '#ff8a4c']

const bud = (x: number, z: number, i: number) => [
  ...stalk(x, z),
  ball('#4f9d5d', 0.085, [x, 0.49, z], 0.8),
  ball(PETALS[i % 4], 0.065, [x, 0.55, z], 1.3),
]

const bloom = (x: number, z: number, i: number) => [
  ...stalk(x, z),
  ...[0, 1, 2, 3, 4].map((p) =>
    ball(PETALS[i % 4], 0.085, [x + Math.cos(p * 1.256) * 0.1, 0.52, z + Math.sin(p * 1.256) * 0.1], 0.55),
  ),
  ball(i % 4 === 1 ? '#c0452e' : '#fff1a8', 0.065, [x, 0.56, z]),
]

const butterfly = (x: number, y: number, z: number) => [
  ...[-1, 1].map((side) => turned(box('#4aa8d8', [0.12, 0.02, 0.14], [x + side * 0.08, y, z]), side * 0.4)),
  box(IRON, [0.03, 0.03, 0.16], [x, y, z]),
]

const flowerBed: PropBuilder = ({ w }) => {
  const at = spots(w)
  const { object, show } = fuseParts(bedding(w), {
    // A trowel left ready beside the bare earth.
    soil: [box(BRASS, [0.1, 0.03, 0.18], [0.05, 0.17, 0]), box(CHERRY, [0.06, 0.05, 0.16], [0.05, 0.17, 0.17])],
    sprout: at.flatMap(([x, z]) => sprout(x, z)),
    bud: at.flatMap(([x, z], i) => bud(x, z, i)),
    bloom: [...at.flatMap(([x, z], i) => bloom(x, z, i)), ...butterfly(-w * 0.28, 0.86, 0.05), ...sparkle(w * 0.36, 0.84, -0.1, 0.16)],
  })
  const look = (stage: Stage) => show({ soil: stage === 'soil', sprout: stage === 'sprout', bud: stage === 'bud', bloom: stage === 'bloom' })
  look('bloom')
  return { object, update: (_state, _served, signs) => look(stageOf(signs?.grow)) }
}

const STONE = '#e8ddc8'

/** A round stone basin with a bowl on a pillar, water spilling over. */
const fountain: PropBuilder = () => {
  const drops = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 + 0.2
    return [[0.14, 1.28], [0.3, 1.2], [0.43, 0.98], [0.5, 0.68], [0.55, 0.4]].map(([r, y], n) =>
      ball(n % 2 ? SHINE : WATER, 0.05, [Math.cos(a) * r, y, Math.sin(a) * r], 1.5),
    )
  }).flat()
  return {
    object: solid(
      cylinder(STONE, 0.88, 0.28, [0, 0, 0], 0.94),
      cylinder(WHITE, 0.96, 0.08, [0, 0.26, 0]),
      cylinder(WATER, 0.82, 0.02, [0, 0.34, 0]),
      cylinder(SHINE, 0.56, 0.006, [0, 0.36, 0]),
      cylinder(WATER, 0.5, 0.008, [0, 0.362, 0]),
      cylinder(STONE, 0.14, 0.6, [0, 0.34, 0]),
      cylinder(STONE, 0.18, 0.14, [0, 0.86, 0], 0.4),
      cylinder(WATER, 0.36, 0.02, [0, 1.0, 0]),
      cylinder(STONE, 0.07, 0.24, [0, 1.0, 0]),
      ball(BRASS, 0.1, [0, 1.3, 0]),
      ...drops,
    ),
  }
}

/** A slatted bench on iron legs. */
const parkBench: PropBuilder = ({ w }) => {
  const long = w - 0.2
  return {
    object: solid(
      ...[-0.13, 0.04, 0.21].map((z) => box(TIMBER, [long, 0.06, 0.14], [0, 0.34, z])),
      ...[0.52, 0.7].map((y) => box(TIMBER, [long, 0.13, 0.06], [0, y, -0.24])),
      ...[-1, 1].flatMap((side) => {
        const x = side * (long / 2 - 0.08)
        return [
          box(IRON, [0.08, 0.36, 0.08], [x, 0, 0.2]),
          box(IRON, [0.08, 0.84, 0.08], [x, 0, -0.27]),
          box(IRON, [0.09, 0.05, 0.5], [x, 0.54, -0.02]),
          box(IRON, [0.06, 0.2, 0.06], [x, 0.36, 0.2]),
        ]
      }),
    ),
  }
}

/** A round leafy tree with a few red apples. */
const tree: PropBuilder = () => ({
  object: solid(
    cylinder(TIMBER_DARK, 0.13, 0.7, [0, 0, 0], 0.09),
    ball('#3f8f5b', 0.46, [0, 1.06, 0], 0.95),
    ball('#4f9d5d', 0.32, [-0.2, 1.34, 0.08]),
    ball('#6fb56f', 0.3, [0.2, 1.44, -0.06]),
    ball('#2f7a4b', 0.28, [0.24, 0.94, 0.14]),
    ...[[-0.3, 1.1, 0.36], [0.14, 1.28, 0.42], [0.34, 1.62, 0.12], [-0.3, 1.55, 0.2]].map(([x, y, z]) => ball(CHERRY, 0.075, [x, y, z])),
    ...[[-0.3, 0.2], [0.26, 0.3]].map(([x, z]) => ball('#6fb56f', 0.11, [x, 0.04, z], 0.6)),
  ),
})

export const gardenProps: Record<string, PropBuilder> = { flowerBed, fountain, parkBench, tree }
