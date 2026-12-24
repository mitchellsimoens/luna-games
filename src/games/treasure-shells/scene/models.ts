/** Shells, the crab, and what is hidden in the sand. */
import {
  BoxGeometry, CapsuleGeometry, Color, Float32BufferAttribute, OctahedronGeometry, SphereGeometry, type BufferGeometry, type MeshStandardMaterialParameters,
} from 'three'
import { build, part, type Part } from '../../../platform/three/build'
import type { ThemeId } from '../../../platform/storage/schemas'
import { LOOKS, type Look } from '../content/looks'
import { TREASURE_IDS, type TreasureId } from '../content/treasures'

const sides = (make: (side: -1 | 1) => Part): Part[] => [make(-1), make(1)]
const up = Math.PI / 2

// ---- treasures: about one unit across, looking along +z ----
const face = (x: number, y: number, z: number, apart: number): Part[] => sides((s) => part('bead', '#1d1d2b', [x + s * apart, y, z], [0.09, 0.12, 0.07]))
const GOLD = '#ffc52e'

const TREASURE_PARTS: Readonly<Record<TreasureId, readonly Part[]>> = {
  star: [part('star', '#ff7a45', [0, 0, 0], [1.05, 1.05, 1.6]), ...face(0, 0.06, 0.18, 0.12), part('bead', '#ffd9a8', [0, -0.1, 0.18], [0.14, 0.05, 0.05])],
  fish: [
    part('ball', '#2f9bff', [-0.06, 0, 0], [0.76, 0.58, 0.36]), part('cone', '#ffd02e', [0.42, 0, 0], [0.5, 0.34, 0.16], [0, 0, up]),
    part('ball', '#ffffff', [-0.02, 0, 0], [0.14, 0.6, 0.38]), part('cone', '#ffd02e', [-0.02, 0.32, 0], [0.32, 0.2, 0.1]),
    part('bead', '#ffffff', [-0.27, 0.08, 0.14], 0.16), part('bead', '#1d1d2b', [-0.29, 0.08, 0.2], 0.09),
  ],
  crown: [
    part('tube', GOLD, [0, -0.2, 0], [0.84, 0.3, 0.5]),
    ...[-0.3, 0, 0.3].flatMap((x) => [part('cone', GOLD, [x, 0.12, 0.05], [0.3, 0.46, 0.24]), part('bead', '#ffffff', [x, 0.38, 0.05], 0.13)]),
    ...[-0.24, 0, 0.24].map((x, i) => part('bead', i === 1 ? '#3f9dff' : '#e0323f', [x, -0.2, 0.24], 0.15)),
  ],
  gem: [part('cone', '#38d6e8', [0, -0.16, 0], [0.86, 0.6, 0.5], [Math.PI, 0, 0]), part('tube', '#7eeaf5', [0, 0.2, 0], [0.86, 0.14, 0.5]), part('box', '#ffffff', [-0.14, 0.2, 0.26], [0.2, 0.06, 0.02])],
  key: [
    part('ring', '#a566ff', [0, 0.27, 0], [0.56, 0.56, 0.7]), part('block', '#a566ff', [0, -0.18, 0], [0.13, 0.62, 0.13]),
    part('block', '#a566ff', [0.13, -0.4, 0], [0.24, 0.12, 0.12]), part('block', '#a566ff', [0.11, -0.2, 0], [0.2, 0.1, 0.12]),
  ],
  anchor: [
    part('ring', '#46618f', [0, 0.38, 0], [0.3, 0.3, 0.5]), part('block', '#46618f', [0, -0.02, 0], [0.13, 0.74, 0.13]), part('block', '#46618f', [0, 0.16, 0], [0.5, 0.11, 0.11]),
    ...sides((s) => part('block', '#46618f', [s * 0.2, -0.32, 0], [0.5, 0.13, 0.13], [0, 0, s * 0.6])),
    ...sides((s) => part('cone', '#46618f', [s * 0.4, -0.14, 0], [0.22, 0.24, 0.14])),
  ],
  octopus: [
    part('ball', '#ff6fb0', [0, 0.13, 0], [0.66, 0.66, 0.5]), ...[-0.3, -0.1, 0.1, 0.3].map((x) => part('pill', '#ff6fb0', [x, -0.28, 0.05], [0.28, 0.42, 0.28], [0, 0, x * 1.4])),
    ...face(0, 0.14, 0.25, 0.13), part('bead', '#d13f83', [0, 0.01, 0.24], [0.12, 0.06, 0.05]),
  ],
  coin: [part('tube', GOLD, [0, 0, 0], [0.86, 0.14, 0.86], [up, 0, 0]), part('ring', '#e09a12', [0, 0, 0.05], [0.94, 0.94, 0.5]), part('star', '#fff2b8', [0, 0, 0.08], [0.46, 0.46, 0.5])],
  heart: [
    part('block', '#f0304f', [0, -0.03, 0], [0.5, 0.5, 0.3], [0, 0, up / 2]), ...sides((s) => part('ball', '#f0304f', [s * 0.19, 0.17, 0], [0.52, 0.52, 0.34])),
    part('bead', '#ffffff', [-0.22, 0.24, 0.15], [0.13, 0.09, 0.06]),
  ],
  duck: [
    part('ball', '#ffdf3a', [0.06, -0.15, 0], [0.82, 0.52, 0.46]), part('ball', '#ffdf3a', [-0.2, 0.22, 0], 0.46), part('cone', '#ff8a1f', [-0.46, 0.19, 0], [0.18, 0.2, 0.18], [0, 0, up]),
    part('bead', '#1d1d2b', [-0.27, 0.28, 0.19], 0.09), part('ball', '#f5bd1f', [0.14, -0.14, 0.2], [0.4, 0.24, 0.12]),
  ],
  boat: [
    part('dome', '#a0633a', [0, -0.18, 0], [0.94, 0.5, 0.44], [Math.PI, 0, 0]), part('block', '#5f3a20', [0, 0.12, 0], [0.06, 0.66, 0.06]),
    part('cone', '#ffffff', [0.2, 0.14, 0], [0.4, 0.56, 0.08]), part('cone', '#e0323f', [-0.17, 0.08, 0], [0.28, 0.42, 0.08]),
  ],
  ring: [part('ring', '#cfd6e6', [0, -0.12, 0], [0.78, 0.78, 0.8]), part('cone', '#2fc76a', [0, 0.27, 0], [0.4, 0.28, 0.32], [Math.PI, 0, 0]), part('tube', '#7df0a5', [0, 0.43, 0], [0.4, 0.07, 0.32])],
  moon: Array.from({ length: 34 }, (_, i) => {
    const a = up + 0.35 + (i / 33) * (Math.PI * 1.22)
    const size = 0.1 + Math.sin((i / 33) * Math.PI) * 0.26
    return part('bead', '#ffe98a', [Math.cos(a) * 0.36 + 0.1, Math.sin(a) * 0.36, 0], size)
  }),
  turtle: [
    part('ball', '#3fae5a', [0, 0, 0.02], [0.7, 0.64, 0.42]), ...[[0, 0], [-0.17, 0.12], [0.17, 0.12], [-0.12, -0.17], [0.12, -0.17]].map(([x, y]) => part('bead', '#1f7a3d', [x, y, 0.19], [0.15, 0.15, 0.08])),
    part('ball', '#a8dc6a', [0, 0.42, 0], [0.28, 0.3, 0.26]), ...face(0, 0.46, 0.12, 0.07),
    ...sides((s) => part('ball', '#a8dc6a', [s * 0.35, 0.22, 0], [0.26, 0.17, 0.14], [0, 0, s * 0.6])), ...sides((s) => part('ball', '#a8dc6a', [s * 0.3, -0.26, 0], [0.2, 0.17, 0.14], [0, 0, -s * 0.6])),
  ],
  cherry: [
    ...sides((s) => part('ball', '#d4152f', [s * 0.23, -0.2, 0], 0.44)), ...sides((s) => part('bead', '#ffffff', [s * 0.23 - 0.09, -0.11, 0.18], [0.1, 0.07, 0.05])),
    ...sides((s) => part('block', '#4b8f3a', [s * 0.12, 0.17, 0], [0.05, 0.48, 0.05], [0, 0, s * 0.45])), part('ball', '#5fc24a', [0.2, 0.4, 0], [0.38, 0.17, 0.1], [0, 0, 0.3]),
  ],
}
export const TREASURE_SHAPES = Object.fromEntries(TREASURE_IDS.map((id) => [id, build(TREASURE_PARTS[id])])) as Record<TreasureId, BufferGeometry>

// ---- shells ----
/** Half a scallop: a fan of ribs around the hinge, which is at 0,0. It opens towards +z. */
function scallop(height: number, [dark, bright]: readonly [string, string]): BufferGeometry {
  const half = new SphereGeometry(0.46, 44, 10, 0, Math.PI * 2, 0, up)
  const at = half.attributes.position
  const [a, b, mixed] = [new Color(dark), new Color(bright), new Color()]
  const colors: number[] = []
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i) + 0.46]
    const rib = Math.cos(Math.atan2(x, z + 0.06) * 13)
    const out = Math.min(1, Math.hypot(x, z) / 0.9)
    // Narrow at the hinge, wavy at the edge.
    const wide = (0.5 + 0.6 * Math.min(1, z / 0.55)) * (1 + rib * 0.035 * out)
    at.setXYZ(i, x * wide, y * height * (1 + rib * 0.13 * out), z * (1 + rib * 0.035 * out))
    mixed.copy(a).lerp(b, Math.min(1, Math.max(0, 0.5 + rib * 0.5)) * (0.35 + out * 0.65))
    colors.push(mixed.r, mixed.g, mixed.b)
  }
  half.setAttribute('color', new Float32BufferAttribute(colors, 3))
  half.computeVertexNormals()
  return half
}
/** The pale inside, a little smaller, and seen from below. */
const lining = (look: Look): BufferGeometry => build([part('tube', look.inside, [0, 0.005, 0.46], [0.84, 0.02, 0.8])])
const pearlBed = (look: Look): BufferGeometry =>
  build([part('ball', look.shell[0], [0, 0, 0.46], [0.94, 0.2, 0.92]), part('tube', look.inside, [0, 0.085, 0.46], [0.8, 0.04, 0.78]), ...sides((s) => part('block', look.shell[1], [s * 0.13, 0.05, 0.02], [0.22, 0.12, 0.13]))])

// ---- the crab ----
const crabBody = ({ crab }: Look): BufferGeometry =>
  build([
    part('ball', crab, [0, 0.24, 0], [0.62, 0.34, 0.44]),
    ...sides((s) => part('block', crab, [s * 0.13, 0.42, 0.08], [0.05, 0.22, 0.05])),
    ...sides((s) => part('ball', '#ffffff', [s * 0.13, 0.55, 0.1], 0.17)), ...sides((s) => part('bead', '#1d1d2b', [s * 0.13, 0.58, 0.17], 0.09)),
    part('bead', '#7a1420', [0, 0.27, 0.21], [0.16, 0.05, 0.05]), ...sides((s) => part('bead', '#ffb0a0', [s * 0.2, 0.25, 0.17], [0.1, 0.06, 0.06])),
  ])
const crabClaw = ({ crab }: Look): BufferGeometry =>
  build([part('ball', crab, [0, 0.1, 0], [0.1, 0.24, 0.1]), part('ball', crab, [0, 0.28, 0], [0.24, 0.2, 0.16]), ...sides((s) => part('cone', crab, [s * 0.07, 0.41, 0], [0.1, 0.2, 0.11], [0, 0, s * 0.25]))])
const crabLegs = ({ crab }: Look): BufferGeometry =>
  build([-0.13, 0.02, 0.15].map((z) => part('block', crab, [0.16, -0.05, z], [0.3, 0.06, 0.06], [0, 0, -0.65])))

export interface Stuff {
  lid: BufferGeometry
  lining: BufferGeometry
  bed: BufferGeometry
  crab: BufferGeometry
  claw: BufferGeometry
  legs: BufferGeometry
  finish: MeshStandardMaterialParameters
  drift: { geometry: BufferGeometry; opacity: number; speed: number }
}

const stuffOf = (theme: ThemeId, finish: MeshStandardMaterialParameters, drift: Stuff['drift']): Stuff => {
  const look = LOOKS[theme]
  return { lid: scallop(0.62, look.shell), lining: lining(look), bed: pearlBed(look), crab: crabBody(look), claw: crabClaw(look), legs: crabLegs(look), finish, drift }
}

export const STUFF: Readonly<Record<ThemeId, Stuff>> = {
  cozy: stuffOf('cozy', { roughness: 0.6 }, { geometry: new SphereGeometry(0.14, 14, 10), opacity: 0.5, speed: 0.25 }),
  candy: stuffOf('candy', { roughness: 0.15 }, { geometry: new CapsuleGeometry(0.1, 0.32, 4, 10), opacity: 0.9, speed: 0.35 }),
  night: stuffOf('night', { roughness: 0.3 }, { geometry: new OctahedronGeometry(0.13), opacity: 0.9, speed: 0.12 }),
}
export const paper = new BoxGeometry(0.15, 0.15, 0.03)
