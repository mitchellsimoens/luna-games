import {
  BoxGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  type BufferGeometry,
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

/**
 * Bakes parts that never move on their own into one mesh, so a person or a piece of furniture
 * costs one draw call instead of a dozen. Give a `key` to share the result between copies.
 */
export function fuse(parts: readonly Mesh[], key = `fused${geometries.size}`): Mesh {
  const merged = geometry(key, () => {
    const baked = parts.map((part) => {
      part.updateMatrix()
      const g = part.geometry.clone().applyMatrix4(part.matrix)
      const { r, g: green, b } = (part.material as MeshStandardMaterial).color
      const colors = Array.from({ length: g.getAttribute('position').count }, () => [r, green, b]).flat()
      return g.setAttribute('color', new Float32BufferAttribute(colors, 3))
    })
    const whole = mergeGeometries(baked)
    baked.forEach((g) => g.dispose())
    return whole
  })
  return place(new Mesh(merged, fusedPaint()), [0, 0, 0])
}

export function disposeShapes(): void {
  geometries.forEach((g) => g.dispose())
  materials.forEach((m) => m.dispose())
  geometries.clear()
  materials.clear()
}
