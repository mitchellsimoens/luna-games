/** The garden: a flower bed that grows, a fountain, a bench and a tree. */
import type { Mesh } from 'three'
import { ball, box, cylinder, fuseParts, type PropBuilder, type PropModel } from '../../../engines/business-sim'
import { BRASS, CHERRY, GREENS, IRON, SHINE, TIMBER, TIMBER_DARK, WATER, WHITE, oval, sized, solid, sparkle, turned } from './palette'

type Grow = NonNullable<Parameters<NonNullable<PropModel['update']>>[2]>['grow']
type Stage = 'soil' | 'sprout' | 'bud' | 'bloom' | 'thirsty'

/** What to draw for a step and phase. With nothing said, it is simply a garden in flower. */
function stageOf(grow: Grow): Stage {
  if (!grow || grow.phase === 'bloom') return 'bloom'
  if (grow.step === 0) return grow.phase === 'need' ? 'soil' : 'sprout'
  if (grow.phase === 'wait') return 'bud'
  return grow.again ? 'thirsty' : 'sprout'
}

/** Where the plants stand, in two rows. */
const spots = (w: number) =>
  Array.from({ length: 6 }, (_, i) => [((i % 3) - 1) * (w / 3 - 0.06) + (i < 3 ? -0.07 : 0.07), i < 3 ? -0.17 : 0.17] as const)

const bedding = (w: number): Mesh[] => [
  box('#7a5238', [w - 0.2, 0.14, 0.7]),
  ...[-0.39, 0.39].map((z) => box(TIMBER, [w - 0.04, 0.24, 0.1], [0, 0, z])),
  ...[-1, 1].map((x) => box(TIMBER, [0.1, 0.241, 0.7], [x * (w / 2 - 0.07), 0, 0])),
  ...spots(w).map(([x, z]) => oval('#5c3b28', 0.16, 0.12, 0.03, [x, 0.14, z])),
]

const leaf = (color: string, x: number, y: number, z: number, side: number) =>
  turned(oval(color, 0.12, 0.055, 0.035, [x + side * 0.1, y, z]), side * 0.5)

const sprout = (x: number, z: number) => [
  cylinder(GREENS, 0.022, 0.14, [x, 0.15, z]),
  ...[-1, 1].map((side) => turned(oval('#7ccf6a', 0.09, 0.045, 0.035, [x + side * 0.07, 0.27, z]), side * 0.4)),
]

const stalk = (x: number, z: number, tall = 0.34) => [
  cylinder(GREENS, 0.028, tall, [x, 0.15, z]),
  ...[-1, 1].map((side) => leaf('#5cb85c', x, 0.26, z, side)),
]

interface Kind {
  petals: string
  heart: string
  /** The head of one flower in bloom. */
  head(x: number, z: number, petals: string, heart: string): Mesh[]
}

/** Petals in a ring round a heart, tipped toward the camera. */
const ring = (x: number, y: number, z: number, n: number, out: number, size: number, color: string) =>
  Array.from({ length: n }, (_, p) => {
    const a = (p / n) * Math.PI * 2
    return ball(color, size, [x + Math.cos(a) * out, y - Math.sin(a) * out * 0.45, z + Math.sin(a) * out], 0.55)
  })

const tulip: Kind = {
  petals: '#f2576f',
  heart: '#fff1a8',
  head: (x, z, petals, heart) => [
    ...stalk(x, z),
    ball(petals, 0.12, [x, 0.55, z], 1.15),
    ...[-0.07, 0, 0.07].map((dx) => ball(petals, 0.055, [x + dx, 0.67, z], 1.5)),
    ball(heart, 0.035, [x, 0.66, z + 0.08]),
  ],
}
const sunflower: Kind = {
  petals: '#ffd23f',
  heart: '#7a4a22',
  head: (x, z, petals, heart) => [...stalk(x, z, 0.44), ...ring(x, 0.64, z, 9, 0.13, 0.07, petals), ball(heart, 0.1, [x, 0.66, z], 0.7)],
}
const violet: Kind = {
  petals: '#9a5ee0',
  heart: '#fff1a8',
  head: (x, z, petals, heart) =>
    [[-0.11, 0.42, 0.02], [0.1, 0.46, -0.03], [0, 0.56, 0.04]].flatMap(([dx, y, dz]) => [
      cylinder(GREENS, 0.018, y - 0.15, [x + dx, 0.15, z + dz]),
      ...ring(x + dx, y, z + dz, 5, 0.06, 0.05, petals),
      ball(heart, 0.032, [x + dx, y + 0.02, z + dz]),
    ]),
}
const daisy: Kind = {
  petals: '#ffffff',
  heart: '#ffb12b',
  head: (x, z, petals, heart) => [...stalk(x, z), ...ring(x, 0.52, z, 7, 0.12, 0.072, petals), ball(heart, 0.082, [x, 0.55, z], 0.8)],
}

const bud = (x: number, z: number, petals: string) => [
  ...stalk(x, z),
  ball('#4f9d5d', 0.085, [x, 0.49, z], 0.8),
  ball(petals, 0.065, [x, 0.55, z], 1.3),
]

/** Bent right over, faded, with the head hanging at the soil and dry leaves. */
const drooping = (x: number, z: number, side: number) => [
  cylinder('#8a9a4a', 0.026, 0.3, [x, 0.15, z]),
  turned(box('#8a9a4a', [0.2, 0.045, 0.045], [x + side * 0.09, 0.43, z]), side * 0.15),
  cylinder('#8a9a4a', 0.022, 0.16, [x + side * 0.18, 0.28, z]),
  ball('#b98a8f', 0.095, [x + side * 0.18, 0.25, z + 0.02], 0.8),
  ball('#a87a6a', 0.05, [x + side * 0.18, 0.17, z + 0.05], 1.4),
  ...[-1, 1].map((s) => leaf('#b59a4a', x, 0.17, z + 0.03, s)),
  box('#c9a06a', [0.14, 0.012, 0.02], [x - side * 0.14, 0.175, z + 0.1]),
]

const butterfly = (x: number, y: number, z: number) => [
  ...[-1, 1].map((side) => turned(box('#4aa8d8', [0.12, 0.02, 0.14], [x + side * 0.08, y, z]), side * 0.4)),
  box(IRON, [0.03, 0.03, 0.16], [x, y, z]),
]

/** A bed of one kind of flower, in the colors chosen or its own. */
const bedOf =
  (kind: Kind): PropBuilder =>
  ({ w }, paint) => {
    const [petals, heart = kind.heart] = paint?.colors ?? [kind.petals, kind.heart]
    const at = spots(w)
    const { object, show } = fuseParts(bedding(w), {
      // A trowel left ready beside the bare earth.
      soil: [box(BRASS, [0.1, 0.03, 0.18], [0.05, 0.17, 0]), box(CHERRY, [0.06, 0.05, 0.16], [0.05, 0.17, 0.17])],
      sprout: at.flatMap(([x, z]) => sprout(x, z)),
      bud: at.flatMap(([x, z]) => bud(x, z, petals)),
      bloom: [...at.flatMap(([x, z]) => kind.head(x, z, petals, heart)), ...butterfly(-w * 0.28, 0.92, 0.05), ...sparkle(w * 0.36, 0.9, -0.1, 0.16)],
      thirsty: at.flatMap(([x, z], i) => drooping(x, z, i % 2 ? 1 : -1)),
    })
    const look = (stage: Stage) =>
      show({ soil: stage === 'soil', sprout: stage === 'sprout', bud: stage === 'bud', bloom: stage === 'bloom', thirsty: stage === 'thirsty' })
    look('bloom')
    // Low enough to do without, and a bed then costs one draw instead of two.
    object.castShadow = false
    return { object, update: (_state, _served, signs) => look(stageOf(signs?.grow)) }
  }

const STONE = '#e8ddc8'

/** Leaves floating in the fountain and lying round it. */
const fallen = () =>
  Array.from({ length: 16 }, (_, i) => {
    const a = i * 2.4
    const r = i < 11 ? 0.18 + ((i * 0.37) % 0.6) : 0.95
    return turned(oval(['#d9822b', '#b5532f', '#e9b949'][i % 3], 0.16, 0.09, 0.04, [Math.cos(a) * r, i < 11 ? 0.38 : 0.01, Math.sin(a) * r]), a)
  })

/** A round stone basin with a bowl on a pillar, water spilling over. */
const fountain: PropBuilder = ({ w }) => {
  // Drawn for two tiles across, and shrunk to fit where it stands.
  const fit = Math.min(1, w / 2)
  const drops = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 + 0.2
    return [[0.14, 1.28], [0.3, 1.2], [0.43, 0.98], [0.5, 0.68], [0.55, 0.4]].map(([r, y], n) =>
      ball(n % 2 ? SHINE : WATER, 0.05, [Math.cos(a) * r, y, Math.sin(a) * r], 1.5),
    )
  }).flat()
  const { object, show } = fuseParts(
    sized([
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
    ], fit),
    { leaves: sized(fallen(), fit) },
  )
  const look = (untidy: boolean) => show({ leaves: untidy })
  look(false)
  object.castShadow = false
  return { object, update: (_state, _served, signs) => look(signs?.untidy ?? false) }
}

/** A slatted bench on iron legs. */
export const benchParts = (w: number): Mesh[] => {
  const long = w - 0.2
  return [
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
  ]
}

const parkBench: PropBuilder = ({ w }) => ({ object: solid(...benchParts(w)) })

/** A round leafy tree with a few red apples. */
export const treeParts = (): Mesh[] => [
    cylinder(TIMBER_DARK, 0.13, 0.7, [0, 0, 0], 0.09),
    ball('#3f8f5b', 0.46, [0, 1.06, 0], 0.95),
    ball('#4f9d5d', 0.32, [-0.2, 1.34, 0.08]),
    ball('#6fb56f', 0.3, [0.2, 1.44, -0.06]),
    ball('#2f7a4b', 0.28, [0.24, 0.94, 0.14]),
    ...[[-0.3, 1.1, 0.36], [0.14, 1.28, 0.42], [0.34, 1.62, 0.12], [-0.3, 1.55, 0.2]].map(([x, y, z]) => ball(CHERRY, 0.075, [x, y, z])),
    ...[[-0.3, 0.2], [0.26, 0.3]].map(([x, z]) => ball('#6fb56f', 0.11, [x, 0.04, z], 0.6)),
]

const tree: PropBuilder = () => ({ object: solid(...treeParts()) })

export const gardenProps: Record<string, PropBuilder> = {
  flowerBed: bedOf(tulip), sunflowerBed: bedOf(sunflower), violetBed: bedOf(violet), daisyBed: bedOf(daisy),
  fountain, parkBench, tree,
}
