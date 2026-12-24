/** Cats and the frame they sit in. */
import {
  CapsuleGeometry, DodecahedronGeometry, ExtrudeGeometry, OctahedronGeometry, Path, Shape, SphereGeometry, type BufferGeometry, type MeshStandardMaterialParameters,
} from 'three'
import { build, type Part } from '../../../platform/three/build'
import type { ThemeId } from '../../../platform/storage/schemas'
import { LOOKS, type CatPaint } from '../content/looks'
import { COLUMNS, ROWS, type Side } from '../engine/match'
import { home, RIM } from './layout'

const both = (part: (side: -1 | 1) => Part): Part[] => [part(-1), part(1)]

/** A round head looking at the player, a little smaller than its window. */
function head(side: Side, { fur, soft, dark }: CatPaint): BufferGeometry {
  // The two sides differ in shape too, for players who see colours differently.
  const mine = side === 'me'
  const lean = mine ? 0.42 : 0.85
  return build([
    { shape: 'ball', color: fur, at: [0, -0.04, 0], size: [0.76, 0.7, 0.56] },
    ...both((s) => ({ shape: 'cone', color: fur, at: [s * 0.235, 0.265, 0], size: [0.27, 0.3, 0.2], turn: [0, 0, -s * lean] })),
    ...both((s) => ({ shape: 'cone', color: soft, at: [s * 0.23, 0.25, 0.06], size: [0.15, 0.2, 0.14], turn: [0, 0, -s * lean] })),
    ...(mine
      ? [-1, 0, 1].map((i): Part => ({ shape: 'pill', color: dark, at: [i * 0.1, 0.23 - Math.abs(i) * 0.02, 0.17], size: [0.09, 0.15, 0.1], turn: [-0.7, 0, -i * 0.3] }))
      : both((s) => ({ shape: 'ball', color: dark, at: [s * 0.16, 0.035, 0.13], size: [0.3, 0.27, 0.3], turn: [0, 0, s * 0.4] }))),
    ...both((s) => ({ shape: 'bead', color: soft, at: [s * 0.07, -0.16, 0.21], size: [0.19, 0.15, 0.14] })),
    { shape: 'bead', color: '#e8627c', at: [0, -0.095, 0.285], size: [0.09, 0.06, 0.05] },
    ...both((s) => ({ shape: 'bead', color: '#ff9db0', at: [s * 0.26, -0.13, 0.175], size: [0.12, 0.08, 0.06] })),
  ])
}

/** Apart from the head, so they can blink and look around. */
export const eyes = build([
  ...both((s) => ({ shape: 'bead', color: '#ffffff', at: [s * 0.14, 0, 0], size: [0.17, 0.2, 0.08] })),
  ...both((s) => ({ shape: 'bead', color: '#26203a', at: [s * 0.135, -0.005, 0.03], size: [0.11, 0.145, 0.06] })),
  ...both((s) => ({ shape: 'bead', color: '#ffffff', at: [s * 0.135 + 0.025, 0.035, 0.055], size: [0.04, 0.045, 0.03] })),
])

const headsOf = (theme: ThemeId): Record<Side, BufferGeometry> => ({ me: head('me', LOOKS[theme].cats.me), them: head('them', LOOKS[theme].cats.them) })

function roundedBox(halfWidth: number, halfHeight: number, r: number): Shape {
  const shape = new Shape()
  shape.absarc(halfWidth - r, halfHeight - r, r, 0, Math.PI / 2)
  shape.absarc(-halfWidth + r, halfHeight - r, r, Math.PI / 2, Math.PI)
  shape.absarc(-halfWidth + r, -halfHeight + r, r, Math.PI, Math.PI * 1.5)
  shape.absarc(halfWidth - r, -halfHeight + r, r, Math.PI * 1.5, Math.PI * 2)
  return shape
}

/** A window shaped like a cat: a circle with two ears. */
function windowAt(x: number, y: number): Path {
  const r = 0.415
  const low = y - 0.045
  const degrees = Math.PI / 180
  const path = new Path()
  path.absarc(x, low, r, 152 * degrees, 388 * degrees)
  path.lineTo(x + 0.37, y + 0.43)
  path.lineTo(x + Math.cos(68 * degrees) * r, low + Math.sin(68 * degrees) * r)
  path.absarc(x, low, r, 68 * degrees, 112 * degrees)
  path.lineTo(x - 0.37, y + 0.43)
  path.closePath()
  return path
}

const [HALF_WIDTH, HALF_HEIGHT] = [COLUMNS / 2 + RIM, ROWS / 2 + RIM]

export const front = (() => {
  const shape = roundedBox(HALF_WIDTH, HALF_HEIGHT, 0.5)
  shape.holes = Array.from({ length: COLUMNS * ROWS }, (_, i) => windowAt(...home(i)))
  return new ExtrudeGeometry(shape, { depth: 0.12, curveSegments: 8, bevelSize: 0.025, bevelThickness: 0.03, bevelSegments: 1 })
})()
export const back = new ExtrudeGeometry(roundedBox(HALF_WIDTH - 0.06, HALF_HEIGHT - 0.06, 0.45), { depth: 0.08, bevelEnabled: false })

/** Hearts fly when somebody wins. */
export const heart = (() => {
  const s = new Shape()
  s.moveTo(0, -0.16)
  s.bezierCurveTo(-0.3, 0.04, -0.15, 0.24, 0, 0.1)
  s.bezierCurveTo(0.15, 0.24, 0.3, 0.04, 0, -0.16)
  return new ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false, curveSegments: 6 }).center()
})()

export interface Stuff {
  heads: Readonly<Record<Side, BufferGeometry>>
  /** How the cats and the frame take the light. */
  finish: MeshStandardMaterialParameters
  drift: { geometry: BufferGeometry; opacity: number; speed: number }
}

export const STUFF: Readonly<Record<ThemeId, Stuff>> = {
  // Balls of wool roll by.
  cozy: { heads: headsOf('cozy'), finish: { roughness: 0.85 }, drift: { geometry: new DodecahedronGeometry(0.2, 1), opacity: 0.6, speed: 0.25 } },
  candy: { heads: headsOf('candy'), finish: { roughness: 0.15 }, drift: { geometry: new CapsuleGeometry(0.1, 0.32, 4, 10), opacity: 0.9, speed: 0.35 } },
  night: { heads: headsOf('night'), finish: { roughness: 0.35, metalness: 0.1 }, drift: { geometry: new OctahedronGeometry(0.13), opacity: 0.9, speed: 0.12 } },
}

/** Little puffs when a cat lands. */
export const puff = new SphereGeometry(0.07, 8, 6)
