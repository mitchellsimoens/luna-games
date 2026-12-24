import {
  BoxGeometry, BufferAttribute, CapsuleGeometry, Color, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Matrix4, Euler,
  Quaternion, Shape, SphereGeometry, TorusGeometry, Vector3, type BufferGeometry,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

type Triple = readonly [number, number, number]

/** A coloured lump. All basic shapes are one unit across, so a scale is a size. */
export interface Part {
  shape: keyof typeof BASIC
  color: string
  at: Triple
  size: Triple
  turn?: Triple
}

export function starShape(points = 5, outer = 0.5, inner = 0.24): Shape {
  const shape = new Shape()
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r)
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  return shape.closePath() as Shape
}

const star = () =>
  new ExtrudeGeometry(starShape(), { depth: 0.14, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }).translate(0, 0, -0.07)

const BASIC = {
  ball: () => new SphereGeometry(0.5, 20, 14),
  /** A ball for small things: a quarter of the triangles. */
  bead: () => new SphereGeometry(0.5, 11, 7),
  box: () => new BoxGeometry(1, 1, 1),
  /** A box with soft edges. */
  block: () => new RoundedBoxGeometry(1, 1, 1, 2, 0.14),
  cone: () => new ConeGeometry(0.5, 1, 16),
  tube: () => new CylinderGeometry(0.5, 0.5, 1, 20),
  pill: () => new CapsuleGeometry(0.25, 0.5, 6, 14),
  ring: () => new TorusGeometry(0.38, 0.12, 10, 28),
  dome: () => new SphereGeometry(0.5, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
  star,
} as const

/** One mesh out of many lumps: the colours live in the corners, so it is a single draw call. */
export function build(parts: readonly Part[]): BufferGeometry {
  const lumps = parts.map(({ shape, color, at, size, turn = [0, 0, 0] }) => {
    const made = BASIC[shape]()
    const geometry = made.index ? made.toNonIndexed() : made
    geometry.deleteAttribute('uv')
    geometry.applyMatrix4(
      new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(...size)),
    )
    const { r, g, b } = new Color(color)
    const colors = new Float32Array(geometry.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) colors.set([r, g, b], i)
    geometry.setAttribute('color', new BufferAttribute(colors, 3))
    return geometry
  })
  const merged = mergeGeometries(lumps)
  lumps.forEach((l) => l.dispose())
  if (!merged) throw new Error('These parts do not fit together')
  return merged
}

export const part = (shape: Part['shape'], color: string, at: Triple, size: Triple | number, turn?: Triple): Part => ({
  shape, color, at, size: typeof size === 'number' ? [size, size, size] : size, turn,
})

/** Two shiny eyes looking up at the player, `apart` across z, with an optional smile. */
export function eyes(x: number, y: number, z: number, apart: number, size = 0.16): Part[] {
  return [-1, 1].flatMap((side) => [
    part('ball', '#ffffff', [x, y, z + side * apart], size * 1.35),
    part('ball', '#1d1d2b', [x + size * 0.3, y + size * 0.38, z + side * apart], size * 0.95),
    part('ball', '#ffffff', [x + size * 0.38, y + size * 0.78, z + side * apart - size * 0.18], size * 0.32),
  ])
}

export const cheeks = (x: number, y: number, z: number, apart: number, color = '#ff8fb3'): Part[] =>
  [-1, 1].map((side) => part('ball', color, [x, y, z + side * apart], [0.13, 0.08, 0.13]))
