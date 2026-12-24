/** A camera looking down at a table. One square is one unit; boards lie flat around their own middle. */

export interface Camera {
  /** The point on the ground it looks at. */
  x: number
  z: number
  distance: number
}

export type Point = readonly [x: number, y: number, z: number]

export const FOV = 24
/** How steeply the camera looks down, in radians. Steep keeps far squares easy to tap. */
export const TILT = (64 * Math.PI) / 180
const MARGIN = 1.04
const TAN = Math.tan((FOV * Math.PI) / 360)

/** Where a point lands on screen: -1 to 1 both ways. */
export function project([x, y, z]: Point, camera: Camera, aspect: number, tilt = TILT): [number, number] {
  const dz = z - camera.z
  const depth = camera.distance - (y * Math.sin(tilt) + dz * Math.cos(tilt))
  return [(x - camera.x) / (depth * TAN * aspect), (y * Math.cos(tilt) - dz * Math.sin(tilt)) / (depth * TAN)]
}

/** A camera that shows all the points as big as they will go. */
export function frame(points: readonly Point[], aspect: number, tilt = TILT): Camera {
  let camera: Camera = { x: 0, z: 0, distance: 40 }
  for (let i = 0; i < 40; i++) {
    const seen = points.map((p) => project(p, camera, aspect, tilt))
    const [left, right] = [Math.min(...seen.map((s) => s[0])), Math.max(...seen.map((s) => s[0]))]
    const [low, high] = [Math.min(...seen.map((s) => s[1])), Math.max(...seen.map((s) => s[1]))]
    camera = {
      x: camera.x + ((left + right) / 2) * camera.distance * TAN * aspect,
      z: camera.z - (((low + high) / 2) * camera.distance * TAN) / Math.sin(tilt),
      distance: camera.distance * Math.max((right - left) / 2, (high - low) / 2),
    }
  }
  return { ...camera, distance: camera.distance * MARGIN }
}

export const cameraPosition = ({ x, z, distance }: Camera, tilt = TILT): [number, number, number] => [
  x,
  distance * Math.sin(tilt),
  z + distance * Math.cos(tilt),
]

export const cellCentre = (cell: number, size: number): [x: number, z: number] => [
  (cell % size) - (size - 1) / 2,
  Math.floor(cell / size) - (size - 1) / 2,
]

export function cellAt(x: number, z: number, size: number): number | null {
  const column = Math.floor(x + size / 2)
  const row = Math.floor(z + size / 2)
  return column < 0 || row < 0 || column >= size || row >= size ? null : row * size + column
}
