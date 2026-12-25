import type { Point } from '../../../platform/three/camera'
import type { Board, Place, There } from '../engine/board'

/** One tile, in units of the scene. Tiles touch each other, and layers lie right on each other. */
export const TILE = { width: 0.78, depth: 1, height: 0.36 }
export const TILT = (71 * Math.PI) / 180
const EDGE = 0.45

export interface Nook {
  x: number
  z: number
}
export type Spot3 = Nook & { y: number }

/** The middle of the tile's underside. */
export const spotOf = ({ x, z, layer }: Place): Spot3 => ({ x: (x / 2) * TILE.width, y: layer * TILE.height, z: (z / 2) * TILE.depth })
export const TOP = TILE.height

export function bedOf({ places }: Board): { width: number; depth: number } {
  const far = (of: (p: Place) => number) => Math.max(...places.map((p) => Math.abs(of(p)) + 1))
  return { width: far((p) => p.x) * TILE.width + EDGE * 2, depth: far((p) => p.z) * TILE.depth + EDGE * 2 }
}

export function cornersOf(board: Board): readonly Point[] {
  const { width, depth } = bedOf(board)
  const high = board.places.map((p): Point => {
    const { x, y, z } = spotOf(p)
    return [x, y + TILE.height, z - TILE.depth / 2]
  })
  return [-1, 1].flatMap((sx) => [-1, 1].map((sz): Point => [(sx * width) / 2, 0, (sz * depth) / 2])).concat(high)
}

/** The front of a tile can be seen a little: a finger there means the tile. */
const FRONT = 0.1

/** The tile a finger points at. `under` says where its line of sight crosses a height. */
export function tileAt(under: (height: number) => Nook | null, { places }: Board, there: There): number | null {
  for (let layer = Math.max(...places.map((p) => p.layer)); layer >= 0; layer--) {
    const at = under((layer + 1) * TILE.height)
    if (!at) continue
    const hit = places.findIndex((p, i) => {
      if (!there[i] || p.layer !== layer) return false
      const { x, z } = spotOf(p)
      return Math.abs(at.x - x) <= TILE.width / 2 && at.z >= z - TILE.depth / 2 && at.z < z + TILE.depth / 2 + FRONT
    })
    if (hit >= 0) return hit
  }
  return null
}
