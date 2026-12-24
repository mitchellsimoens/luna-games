import type { Mesh } from 'three'
import { ball, box, cylinder, fuse } from '../../../engines/business-sim'

export const TIMBER = '#a8704a'
export const TIMBER_DARK = '#7d4f34'
export const TEAL = '#1f8a83'
export const NAVY = '#27406b'
export const BRASS = '#d9a441'
export const LINEN = '#fdf8ee'
export const WICKER = '#dcb06a'
export const WICKER_DARK = '#b07f3f'
/** The restaurant's own colour, so it stands apart from the teal rooms. */
export const CHERRY = '#b8353f'
export const CHERRY_DARK = '#84232f'
export const STEEL = '#c3ccd1'
export const IRON = '#3d4650'
export const PASTA = '#f2c14e'
export const PANCAKE = '#d99a4e'
export const GREENS = '#4f9d5d'

/** Parts that never change, drawn as one. */
export const solid = (...parts: Mesh[]) => fuse(parts)

export const WHITE = '#ffffff'
export const WATER = '#8fd3ea'
export const SHINE = '#eafaff'

type At = [number, number, number]

/** A round slab stretched into an oval. `top` widens or narrows it toward the top. */
export const oval = (color: string, rx: number, rz: number, height: number, at: At = [0, 0, 0], top = 1): Mesh => {
  const mesh = cylinder(color, rx, height, at, rx * top)
  mesh.scale.z = rz
  return mesh
}

/** Turned about the upright axis, for things that lie at an angle. */
export const turned = (mesh: Mesh, angle: number): Mesh => {
  mesh.rotation.y = angle
  return mesh
}

/** A little four-pointed twinkle, standing up so the camera sees it. */
export const sparkle = (x: number, y: number, z: number, size = 0.14, color = '#fff6a8'): Mesh[] => [
  box(color, [size * 0.22, size, size * 0.22], [x, y - size / 2, z]),
  box(color, [size, size * 0.22, size * 0.22], [x, y - size * 0.11, z]),
  ball(color, size * 0.2, [x, y, z]),
]

/** The same parts, drawn smaller or larger about the middle of their spot. */
export const sized = (parts: Mesh[], by: number): Mesh[] => {
  for (const part of parts) {
    part.position.multiplyScalar(by)
    part.scale.multiplyScalar(by)
  }
  return parts
}

/** The same parts, set down somewhere else. */
export const moved = (parts: Mesh[], x: number, z: number): Mesh[] => {
  for (const part of parts) part.position.set(part.position.x + x, part.position.y, part.position.z + z)
  return parts
}
