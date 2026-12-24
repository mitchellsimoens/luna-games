import type { Point } from '../../../platform/three/camera'
import { EXIT_ROW, SIZE, squaresOf, type Car, type Lot } from '../engine/lot'

/** The lot lies flat around 0,0; one square is one unit. The exit is on the right. */
export const TILT = (66 * Math.PI) / 180
export const HALF = SIZE / 2
export const WALL = 0.35
/** Fingers point at roofs, not at the ground. */
export const ROOF = 0.35
export const EXIT_Z = EXIT_ROW + 0.5 - HALF

export interface Nook {
  x: number
  z: number
}

export const CORNERS: readonly Point[] = [
  [-HALF - WALL, 0, -HALF - WALL], [HALF + 1.1, 0, -HALF - WALL], [-HALF - WALL, 0, HALF + WALL], [HALF + 1.1, 0, HALF + WALL], [0, 0.8, -HALF],
]

/** The middle of a car, `off` squares further along its way. */
export const middleOf = ({ x, y, length, across }: Car, off = 0): Nook =>
  across ? { x: x + off + length / 2 - HALF, z: y + 0.5 - HALF } : { x: x + 0.5 - HALF, z: y + off + length / 2 - HALF }

export const along = (car: Car, at: Nook): number => (car.across ? at.x : at.z)

/** The car under a point, or null. */
export function carAt(lot: Lot, { x, z }: Nook): number | null {
  const [column, row] = [Math.floor(x + HALF), Math.floor(z + HALF)]
  if (column < 0 || row < 0 || column >= SIZE || row >= SIZE) return null
  const index = lot.findIndex((car) => squaresOf(car).includes(row * SIZE + column))
  return index < 0 ? null : index
}

/** What a car runs into when it goes on this way: another car, or null for a wall. */
export function inTheWay(lot: Lot, index: number, way: 1 | -1): number | null {
  const car = lot[index]
  for (let step = 1; step < SIZE; step++) {
    const nose = middleOf(car, way > 0 ? step + car.length / 2 - 0.5 : -step - car.length / 2 + 0.5)
    const hit = carAt(lot, nose)
    if (hit !== null && hit !== index) return hit
  }
  return null
}
