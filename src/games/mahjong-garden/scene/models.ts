import { BoxGeometry, CapsuleGeometry, OctahedronGeometry, PlaneGeometry, Shape, ShapeGeometry, SphereGeometry, type BufferGeometry } from 'three'
import { build, part, type Part } from '../../../platform/three/build'
import { onSheet, type Grid } from '../../../platform/three/sheet'
import type { ThemeId } from '../../../platform/storage/schemas'
import { LOOKS, type Look } from '../content/looks'
import { SET_IDS, TILE_SETS, type SetId, type TileSet } from '../content/tiles'
import { TILE } from './layout'

const { width, depth, height } = TILE
/** A hair smaller than its place, so tiles stay apart to the eye. */
const [W, D] = [width - 0.025, depth - 0.03]

const body = ({ top, back }: TileSet): BufferGeometry =>
  build([part('block', back, [0, height * 0.24, 0], [W, height * 0.5, D]), part('block', top, [0, height * 0.66, 0], [W, height * 0.66, D])])
export const BODIES = Object.fromEntries(SET_IDS.map((id) => [id, body(TILE_SETS[id])])) as Readonly<Record<SetId, BufferGeometry>>

/** Six by six pictures. */
export const FACES: Grid = { columns: 6, rows: 6, width: 156, height: 200 }
/** The picture on a tile, lying just above it. */
export const FACE_SHAPES: readonly BufferGeometry[] = Array.from({ length: FACES.columns * FACES.rows }, (_, cell) => {
  const face = new PlaneGeometry(W * 0.96, D * 0.96)
  const { uv } = face.attributes
  for (let i = 0; i < uv.count; i++) uv.setXY(i, ...onSheet(FACES, cell, uv.getX(i), uv.getY(i)))
  return face.rotateX(-Math.PI / 2).translate(0, height * 0.99 + 0.006, 0)
})

const ring = (by: number): BufferGeometry => {
  const outline = (w: number, d: number, r: number) =>
    new Shape().moveTo(-w + r, -d).lineTo(w - r, -d).quadraticCurveTo(w, -d, w, -d + r).lineTo(w, d - r).quadraticCurveTo(w, d, w - r, d)
      .lineTo(-w + r, d).quadraticCurveTo(-w, d, -w, d - r).lineTo(-w, -d + r).quadraticCurveTo(-w, -d, -w + r, -d) as Shape
  const shape = outline(W / 2 + by, D / 2 + by, 0.12)
  shape.holes.push(outline(W / 2 - 0.05, D / 2 - 0.05, 0.08))
  return new ShapeGeometry(shape, 5).rotateX(-Math.PI / 2)
}
export const GLOW = ring(0.035)
export const GLOW_EDGE = ring(0.07)

// ---- what grows where tiles were ----
const around = (n: number, r: number, make: (x: number, z: number, a: number) => Part): Part[] =>
  Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2).map((a) => make(Math.cos(a) * r, Math.sin(a) * r, a))
const flower = (petal: string, { stem }: Look): BufferGeometry =>
  build([
    part('ball', stem, [-0.2, 0.05, 0.1], [0.26, 0.05, 0.14], [0, 0.5, 0.3]), part('ball', stem, [0.2, 0.05, 0.12], [0.26, 0.05, 0.14], [0, -0.5, -0.3]),
    part('tube', stem, [0, 0.1, 0], [0.06, 0.2, 0.06]), ...around(6, 0.17, (x, z, a) => part('bead', petal, [x, 0.22, z], [0.2, 0.08, 0.15], [0, -a, 0])),
    part('ball', petal === '#f6c945' ? '#a4602c' : '#f6c945', [0, 0.25, 0], [0.17, 0.12, 0.17]),
  ])
const lollipop = (color: string): BufferGeometry =>
  build([part('tube', '#ffffff', [0, 0.05, 0.27], [0.05, 0.05, 0.3], [Math.PI / 2, 0, 0]), part('tube', color, [0, 0.12, -0.04], [0.46, 0.12, 0.46]), part('ring', '#ffffff', [0, 0.18, -0.04], [0.4, 0.4, 0.2], [Math.PI / 2, 0, 0]), part('ball', '#ffffff', [0, 0.18, -0.04], [0.1, 0.05, 0.1])])
const nightBloom = (color: string, { stem }: Look): BufferGeometry =>
  build([part('ball', stem, [-0.17, 0.05, 0.12], [0.24, 0.05, 0.12], [0, 0.6, 0.3]), part('ball', stem, [0.17, 0.05, 0.12], [0.24, 0.05, 0.12], [0, -0.6, -0.3]), part('star', color, [0, 0.2, 0], [0.5, 0.5, 0.6], [-Math.PI / 2, 0, 0]), part('ball', '#ffffff', [0, 0.26, 0], [0.12, 0.08, 0.12])])

// ---- the butterfly: its wings turn on the body ----
const wing = ({ wings: [strong, soft] }: Look): BufferGeometry =>
  build([part('ball', strong, [0.17, 0, -0.09], [0.32, 0.03, 0.27], [0, 0.4, 0]), part('ball', soft, [0.18, 0.012, -0.1], [0.18, 0.03, 0.14], [0, 0.4, 0]), part('ball', strong, [0.13, 0, 0.11], [0.22, 0.03, 0.2], [0, -0.5, 0]), part('bead', '#ffffff', [0.14, 0.012, 0.12], [0.09, 0.03, 0.08])])
const bug = (): BufferGeometry =>
  build([part('pill', '#3a2a3c', [0, 0, 0.01], [0.14, 0.3, 0.14], [Math.PI / 2, 0, 0]), part('ball', '#3a2a3c', [0, 0.01, -0.17], 0.11), ...[-1, 1].map((s) => part('tube', '#3a2a3c', [s * 0.05, 0.04, -0.25], [0.015, 0.14, 0.015], [-1.2, 0, s * -0.5]))])

export interface Stuff {
  blooms: readonly BufferGeometry[]
  wing: BufferGeometry
  bug: BufferGeometry
  drift: { geometry: BufferGeometry; opacity: number; speed: number }
}
const stuffOf = (theme: ThemeId, bloom: (color: string, look: Look) => BufferGeometry, drift: Stuff['drift']): Stuff => {
  const look = LOOKS[theme]
  return { blooms: look.blooms.map((color) => bloom(color, look)), wing: wing(look), bug: bug(), drift }
}
export const STUFF: Readonly<Record<ThemeId, Stuff>> = {
  cozy: stuffOf('cozy', flower, { geometry: new SphereGeometry(0.15, 14, 10), opacity: 0.5, speed: 0.25 }),
  candy: stuffOf('candy', lollipop, { geometry: new CapsuleGeometry(0.11, 0.33, 4, 10), opacity: 0.9, speed: 0.35 }),
  night: stuffOf('night', nightBloom, { geometry: new OctahedronGeometry(0.14), opacity: 0.9, speed: 0.12 }),
}
export const petal = new BoxGeometry(0.15, 0.15, 0.03)
