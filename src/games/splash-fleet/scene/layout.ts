/** Where things stand. One square is one unit; a board lies flat around its own middle. */

export interface Place {
  x: number
  z: number
  scale: number
}

export interface Places {
  mine: Place
  theirs: Place
}

export interface Camera {
  /** The point on the ground it looks at. */
  x: number
  z: number
  distance: number
}

type Point = readonly [x: number, y: number, z: number]

export const FOV = 24
/** How steeply the camera looks down, in radians. Steep keeps far squares easy to tap. */
export const TILT = (64 * Math.PI) / 180
/** The rim of the tray around the squares. */
export const RIM = 0.45
/** Room for friends standing up and stars above them. */
const HEADROOM = 0.8
/** How big your own board may be next to theirs. */
const SMALL = [0.56, 0.62, 0.68, 0.74, 0.8] as const
/** Their board may be this much further away if that makes yours bigger. */
const GENEROUS = 1.02
const GAP = 0.5
const MARGIN = 1.04

/** Both boards, beside or above each other: whatever shows theirs biggest, and then yours. */
export function arrange(size: number, aspect: number, placing: boolean): Places {
  // While placing, their board waits below, out of sight.
  if (placing) return { mine: { x: 0, z: 0, scale: 1 }, theirs: { x: 0, z: 0, scale: 0 } }
  const options = SMALL.flatMap((scale) => {
    const reach = (size / 2 + RIM) * (1 + scale) + GAP
    return [{ x: -reach, z: 0, scale }, { x: 0, z: -reach, scale }].map((mine) => {
      const places: Places = { mine, theirs: { x: 0, z: 0, scale: 1 } }
      return { places, distance: frame(corners(places, size, false), aspect).distance }
    })
  })
  const nearest = Math.min(...options.map((o) => o.distance))
  const good = options.filter((o) => o.distance <= nearest * GENEROUS)
  return good.reduce((a, b) => (b.places.mine.scale > a.places.mine.scale ? b : a)).places
}

/** The corners of everything that has to be on screen. */
export function corners(places: Places, size: number, placing: boolean): Point[] {
  return (placing ? [places.mine] : [places.mine, places.theirs]).flatMap(({ x, z, scale }) => {
    const half = (size / 2 + RIM) * scale
    return [-1, 1].flatMap((sx) =>
      [-1, 1].flatMap((sz) => [0, HEADROOM * scale].map((y): Point => [x + sx * half, y, z + sz * half])),
    )
  })
}

const up = [Math.cos(TILT), -Math.sin(TILT)] as const
const back = [Math.sin(TILT), Math.cos(TILT)] as const
const TAN = Math.tan((FOV * Math.PI) / 360)

/** Where a point lands on screen: -1 to 1 both ways. */
export function project([x, y, z]: Point, camera: Camera, aspect: number): [number, number] {
  const dz = z - camera.z
  const depth = camera.distance - (y * back[0] + dz * back[1])
  return [(x - camera.x) / (depth * TAN * aspect), (y * up[0] + dz * up[1]) / (depth * TAN)]
}

/** A camera that shows all the points as big as they will go. */
export function frame(points: readonly Point[], aspect: number): Camera {
  let camera: Camera = { x: 0, z: 0, distance: 40 }
  for (let i = 0; i < 40; i++) {
    const seen = points.map((p) => project(p, camera, aspect))
    const [left, right] = [Math.min(...seen.map((s) => s[0])), Math.max(...seen.map((s) => s[0]))]
    const [low, high] = [Math.min(...seen.map((s) => s[1])), Math.max(...seen.map((s) => s[1]))]
    camera = {
      x: camera.x + ((left + right) / 2) * camera.distance * TAN * aspect,
      z: camera.z - (((low + high) / 2) * camera.distance * TAN) / Math.sin(TILT),
      distance: camera.distance * Math.max((right - left) / 2, (high - low) / 2),
    }
  }
  return { ...camera, distance: camera.distance * MARGIN }
}

export const cameraPosition = ({ x, z, distance }: Camera): [number, number, number] => [
  x,
  distance * back[0],
  z + distance * back[1],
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
