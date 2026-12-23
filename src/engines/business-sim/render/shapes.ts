import {
  BoxGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Skeleton,
  SkinnedMesh,
  SphereGeometry,
  Uint16BufferAttribute,
  type Bone,
  type BufferGeometry,
  type Object3D,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Shared by every prop and person, so a full scene uses few geometries and materials.
const geometries = new Map<string, BufferGeometry>()
const materials = new Map<string, MeshStandardMaterial>()

function geometry(key: string, make: () => BufferGeometry): BufferGeometry {
  let g = geometries.get(key)
  if (!g) geometries.set(key, (g = make()))
  return g
}

export function paint(color: string): MeshStandardMaterial {
  let m = materials.get(color)
  if (!m) materials.set(color, (m = new MeshStandardMaterial({ color, roughness: 0.85 })))
  return m
}

type Triple = [number, number, number]

function place(mesh: Mesh, at: Triple): Mesh {
  mesh.position.set(...at)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

/** `at` is the centre of the bottom face. */
export function box(color: string, size: Triple, at: Triple = [0, 0, 0]): Mesh {
  const mesh = new Mesh(geometry('box', () => new BoxGeometry(1, 1, 1).translate(0, 0.5, 0)), paint(color))
  mesh.scale.set(...size)
  return place(mesh, at)
}

export function cylinder(color: string, radius: number, height: number, at: Triple = [0, 0, 0], topRadius = radius): Mesh {
  const ratio = Math.round((topRadius / radius) * 20) / 20
  const mesh = new Mesh(geometry(`cyl${ratio}`, () => new CylinderGeometry(ratio, 1, 1, 16).translate(0, 0.5, 0)), paint(color))
  mesh.scale.set(radius, height, radius)
  return place(mesh, at)
}

/** `at` is the centre of the ball. */
export function ball(color: string, radius: number, at: Triple = [0, 0, 0], squash = 1): Mesh {
  const mesh = new Mesh(geometry('ball', () => new SphereGeometry(1, 16, 12)), paint(color))
  mesh.scale.set(radius, radius * squash, radius)
  return place(mesh, at)
}

const fusedPaint = () => {
  let m = materials.get('fused')
  if (!m) materials.set('fused', (m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 })))
  return m
}

/** Joins parts into one shape. Each keeps its colour, and the number of its group for shapes that bend. */
function bake(groups: ReadonlyArray<readonly Mesh[]>): BufferGeometry {
  const baked = groups.flatMap((parts, group) =>
    parts.map((part) => {
      part.updateMatrix()
      const g = part.geometry.clone().applyMatrix4(part.matrix)
      const { count } = g.getAttribute('position')
      const { r, g: green, b } = (part.material as MeshStandardMaterial).color
      const each = (values: number[]) => Array.from({ length: count }, () => values).flat()
      g.setAttribute('color', new Float32BufferAttribute(each([r, green, b]), 3))
      if (groups.length === 1) return g
      g.setAttribute('skinIndex', new Uint16BufferAttribute(each([group, 0, 0, 0]), 4))
      return g.setAttribute('skinWeight', new Float32BufferAttribute(each([1, 0, 0, 0]), 4))
    }),
  )
  const whole = mergeGeometries(baked)
  baked.forEach((g) => g.dispose())
  return whole
}

let made = 0
const freshKey = () => `fused${made++}`

/**
 * Bakes parts that never move on their own into one mesh, so a piece of furniture costs one draw
 * call instead of a dozen. Give a `key` to share the result between copies.
 */
export function fuse(parts: readonly Mesh[], key?: string): Mesh {
  const name = key ?? freshKey()
  const shape = geometry(name, () => bake([parts]))
  // A shape nobody else asked for by name goes when its one mesh does.
  if (key === undefined) shape.userData.own = name
  return place(new Mesh(shape, fusedPaint()), [0, 0, 0])
}

/** Takes something off the scene and frees the shapes only it used. */
export function release(object: Object3D): void {
  object.removeFromParent()
  object.traverse((o) => {
    const shape = (o as Partial<Mesh>).geometry
    if (!shape?.userData.own) return
    geometries.delete(shape.userData.own)
    shape.dispose()
  })
}

/** How many shapes and materials are held, to check that nothing piles up. */
export const shapeCount = () => ({ geometries: geometries.size, materials: materials.size })

/** All of a row of parts, none of them, or the first few. */
export type Amount = boolean | number

export interface Changing<Row extends string> {
  object: Mesh
  show(amounts: Record<Row, Amount>): void
}

/**
 * Like `fuse`, for furniture with parts that come and go, such as mess or cups on a shelf. Still one
 * draw call: hidden parts are left out of the list of triangles. Starts with everything showing.
 */
export function fuseParts<Row extends string>(still: readonly Mesh[], rows: Record<Row, readonly Mesh[]>): Changing<Row> {
  const names = Object.keys(rows) as Row[]
  const parts = [still, ...names.map((n) => rows[n])].flat()
  const object = fuse(parts)
  const index = object.geometry.index!
  const all = index.array.slice()
  const sizes = parts.map((p) => p.geometry.index!.count)
  let shown = ''
  return {
    object,
    show(amounts) {
      const counts = names.map((n) => (amounts[n] === true ? rows[n].length : Number(amounts[n])))
      if (counts.join() === shown) return
      shown = counts.join()
      const visible = [still.map(() => true), ...names.map((n, r) => rows[n].map((_part, i) => i < counts[r]))].flat()
      let [from, to] = [0, 0]
      sizes.forEach((size, i) => {
        if (visible[i]) {
          index.array.set(all.subarray(from, from + size), to)
          to += size
        }
        from += size
      })
      object.geometry.setDrawRange(0, to)
      index.needsUpdate = true
    },
  }
}

/**
 * One mesh made of groups of parts that each follow a bone. Parts are placed relative to their bone.
 * Copies share the shape under `key`, but whoever makes one has to dispose its skeleton.
 */
export function fuseLimbs(limbs: ReadonlyArray<{ bone: Bone; parts: readonly Mesh[] }>, key: string): SkinnedMesh {
  const mesh = new SkinnedMesh(geometry(key, () => bake(limbs.map((l) => l.parts))), fusedPaint())
  const bones = limbs.map((l) => l.bone)
  mesh.bind(new Skeleton(bones, bones.map(() => new Matrix4())), new Matrix4())
  place(mesh, [0, 0, 0])
  return mesh
}

export function disposeShapes(): void {
  geometries.forEach((g) => g.dispose())
  materials.forEach((m) => m.dispose())
  geometries.clear()
  materials.clear()
}
