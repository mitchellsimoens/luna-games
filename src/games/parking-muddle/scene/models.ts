/** Toy cars, and the lot they stand in. Every car points to the right, its middle at 0,0. */
import {
  BoxGeometry, BufferGeometry, CapsuleGeometry, DodecahedronGeometry, Float32BufferAttribute, OctahedronGeometry, type MeshStandardMaterialParameters,
} from 'three'
import { build, type Part } from '../../../platform/three/build'
import type { ThemeId } from '../../../platform/storage/schemas'
import { LOOKS, type Kind, type Look } from '../content/looks'
import { EXIT_Z, HALF, WALL } from './layout'

type Triple = readonly [number, number, number]
const sides = (part: (z: -1 | 1) => Part): Part[] => [part(-1), part(1)]
const block = (color: string, at: Triple, size: Triple): Part => ({ shape: 'block', color, at, size })

const lightsAt = (x: number, look: Look): Part[] => [
  ...sides((z) => ({ shape: 'bead', color: look.glow, at: [x, 0.3, z * 0.25], size: [0.1, 0.15, 0.17] })),
  ...sides((z) => ({ shape: 'bead', color: '#e0323f', at: [-x, 0.3, z * 0.28], size: [0.08, 0.12, 0.13] })),
]

/** The cat at the wheel: ears, eyes and a scarf in the wind. */
const driver: readonly Part[] = [
  { shape: 'ball', color: '#f0a04b', at: [-0.12, 0.66, 0], size: [0.4, 0.38, 0.44] },
  ...sides((z) => ({ shape: 'cone', color: '#f0a04b', at: [-0.14, 0.87, z * 0.13], size: [0.13, 0.18, 0.16], turn: [z * 0.3, 0, 0] })),
  ...sides((z) => ({ shape: 'bead', color: '#26203a', at: [0.05, 0.72, z * 0.09], size: [0.05, 0.08, 0.07] })),
  { shape: 'bead', color: '#fff3dd', at: [0.06, 0.61, 0], size: [0.1, 0.12, 0.2] },
  { shape: 'bead', color: '#e8627c', at: [0.11, 0.65, 0], size: [0.04, 0.04, 0.06] },
  { shape: 'pill', color: '#ffffff', at: [-0.38, 0.5, 0], size: [0.18, 0.5, 0.18], turn: [0, 0, 1.35] },
]

const BODIES: Readonly<Record<Kind, (paint: string, look: Look) => Part[]>> = {
  hero: (paint, look) => [
    block(paint, [0, 0.27, 0], [1.72, 0.3, 0.78]),
    block('#ffffff', [0.28, 0.43, 0], [0.9, 0.03, 0.16]),
    block(look.glass, [0.28, 0.53, 0], [0.06, 0.26, 0.6]),
    block(look.tyre, [-0.18, 0.42, 0], [0.62, 0.06, 0.56]),
    ...driver,
    ...lightsAt(0.84, look),
  ],
  car: (paint, look) => [
    block(paint, [0, 0.27, 0], [1.7, 0.3, 0.78]),
    block(look.glass, [-0.08, 0.5, 0], [0.92, 0.27, 0.64]),
    block(paint, [-0.08, 0.63, 0], [0.8, 0.09, 0.66]),
    block(paint, [-0.08, 0.5, 0], [0.1, 0.26, 0.67]),
    ...lightsAt(0.83, look),
  ],
  van: (paint, look) => [
    block(paint, [0, 0.42, 0], [1.68, 0.58, 0.78]),
    block(look.glass, [0.6, 0.53, 0], [0.5, 0.24, 0.8]),
    block('#ffffff', [-0.25, 0.42, 0], [0.8, 0.12, 0.8]),
    block('#ffffff', [-0.25, 0.73, 0], [0.7, 0.07, 0.4]),
    ...lightsAt(0.83, look),
  ],
  bus: (paint, look) => [
    block(paint, [0, 0.46, 0], [2.68, 0.64, 0.8]),
    ...[-0.95, -0.45, 0.05, 0.55].map((x) => block(look.glass, [x, 0.56, 0], [0.38, 0.24, 0.82])),
    block(look.glass, [1.16, 0.54, 0], [0.38, 0.32, 0.72]),
    block('#ffffff', [0, 0.34, 0], [2.7, 0.06, 0.82]),
    block('#ffffff', [-0.3, 0.8, 0], [1.3, 0.06, 0.4]),
    ...lightsAt(1.33, look),
  ],
  truck: (paint, look) => [
    block(look.tyre, [0, 0.2, 0], [2.6, 0.12, 0.6]),
    block(paint, [0.96, 0.44, 0], [0.72, 0.56, 0.76]),
    block(look.glass, [1.14, 0.56, 0], [0.38, 0.24, 0.78]),
    // An open back with something round to carry.
    block('#ffffff', [-0.4, 0.3, 0], [1.86, 0.14, 0.78]),
    ...sides((z) => block(paint, [-0.4, 0.42, z * 0.36], [1.86, 0.2, 0.07])),
    ...[-1.0, -0.4, 0.2].map((x, i): Part => ({ shape: 'ball', color: look.party[i], at: [x, 0.52, 0], size: [0.5, 0.42, 0.5] })),
    ...lightsAt(1.31, look),
  ],
}

const made = new Map<string, BufferGeometry>()
/** Made once for every look, kind and colour. */
export function carShape(theme: ThemeId, kind: Kind, paint: string): BufferGeometry {
  const key = `${theme} ${kind} ${paint}`
  const found = made.get(key)
  if (found) return found
  const shape = build(BODIES[kind](paint, LOOKS[theme]))
  made.set(key, shape)
  return shape
}

/** Two wheels on one axle. The crosses show that they turn. */
const axle = (look: Look): BufferGeometry =>
  build([
    ...sides((z) => ({ shape: 'tube', color: look.tyre, at: [0, 0, z * 0.36], size: [0.34, 0.14, 0.34], turn: [Math.PI / 2, 0, 0] })),
    ...sides((z) => block('#ffffff', [0, 0, z * 0.435], [0.22, 0.06, 0.02])),
    ...sides((z) => block('#ffffff', [0, 0, z * 0.435], [0.06, 0.22, 0.02])),
  ])

export const WHEEL_RADIUS = 0.17
export const axlesOf = (length: number): readonly number[] => [-(length / 2 - 0.45), length / 2 - 0.45]

const TOP = 0.42
function lotShape({ ground, lines, wall }: Look): BufferGeometry {
  const wide = HALF * 2 + WALL * 2
  const gapFrom = EXIT_Z - 0.5
  const gapTo = EXIT_Z + 0.5
  return build([
    { shape: 'box', color: ground, at: [0, -0.15, 0], size: [HALF * 2, 0.3, HALF * 2] },
    // The road out.
    { shape: 'box', color: ground, at: [HALF + 0.75, -0.15, EXIT_Z], size: [1.5, 0.3, 1] },
    ...[0.45, 0.95].flatMap((x) => sides((z): Part => ({ shape: 'box', color: lines, at: [HALF + x, 0.006, EXIT_Z + z * 0.11], size: [0.36, 0.012, 0.09], turn: [0, z * 0.7, 0] }))),
    ...[-2, -1, 0, 1, 2].flatMap((at): Part[] => [
      { shape: 'box', color: lines, at: [at, 0.004, 0], size: [0.035, 0.008, HALF * 2 - 0.1] },
      { shape: 'box', color: lines, at: [0, 0.004, at], size: [HALF * 2 - 0.1, 0.008, 0.035] },
    ]),
    block(wall, [0, TOP / 2 - 0.15, -HALF - WALL / 2], [wide, TOP, WALL]),
    block(wall, [0, TOP / 2 - 0.15, HALF + WALL / 2], [wide, TOP, WALL]),
    block(wall, [-HALF - WALL / 2, TOP / 2 - 0.15, 0], [WALL, TOP, wide]),
    block(wall, [HALF + WALL / 2, TOP / 2 - 0.15, (gapFrom - HALF - WALL) / 2], [WALL, TOP, gapFrom + HALF + WALL]),
    block(wall, [HALF + WALL / 2, TOP / 2 - 0.15, (gapTo + HALF + WALL) / 2], [WALL, TOP, HALF + WALL - gapTo]),
  ])
}

/** Its hinge is at 0,0. */
const barrier = build([
  ...[0, 1, 2, 3].map((i) => block(i % 2 ? '#ffffff' : '#e0323f', [0, 0, 0.17 + i * 0.25], [0.1, 0.1, 0.25])),
  { shape: 'ball', color: '#ffffff', at: [0, 0, 0], size: [0.24, 0.24, 0.24] },
])

export interface Stuff {
  lot: BufferGeometry
  axle: BufferGeometry
  barrier: BufferGeometry
  finish: MeshStandardMaterialParameters
  drift: { geometry: BufferGeometry; opacity: number; speed: number }
}

const stuffOf = (theme: ThemeId, finish: MeshStandardMaterialParameters, drift: Stuff['drift']): Stuff => ({
  lot: lotShape(LOOKS[theme]), axle: axle(LOOKS[theme]), barrier, finish, drift,
})

export const STUFF: Readonly<Record<ThemeId, Stuff>> = {
  cozy: stuffOf('cozy', { roughness: 0.75 }, { geometry: new DodecahedronGeometry(0.16), opacity: 0.55, speed: 0.25 }),
  candy: stuffOf('candy', { roughness: 0.15 }, { geometry: new CapsuleGeometry(0.1, 0.32, 4, 10), opacity: 0.9, speed: 0.35 }),
  night: stuffOf('night', { roughness: 0.3, metalness: 0.1 }, { geometry: new OctahedronGeometry(0.13), opacity: 0.9, speed: 0.12 }),
}

export const paper = new BoxGeometry(0.18, 0.18, 0.03)
/** Points to the right. */
export const arrow = build([{ shape: 'cone', color: '#ffffff', at: [0, 0, 0], size: [0.5, 0.46, 0.2], turn: [0, 0, -Math.PI / 2] }])

/** Headlights on the ground: one square long, bright at the car, nothing at the far end. Added to what is below, so black is invisible. */
export const beam = new BufferGeometry()
  .setAttribute('position', new Float32BufferAttribute([0, 0, -0.3, 0, 0, 0.3, 1, 0, 0.46, 0, 0, -0.3, 1, 0, 0.46, 1, 0, -0.46], 3))
  .setAttribute('color', new Float32BufferAttribute([1, 0.72, 0.32, 1, 0.72, 0.32, 0, 0, 0, 1, 0.72, 0.32, 0, 0, 0, 0, 0, 0], 3))
