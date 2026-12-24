import type { Point } from '../../../platform/three/camera'

/** The beach lies flat around 0,0; one square is one unit. */
export const TILT = (62 * Math.PI) / 180
export const EDGE = 0.45
/** Fingers point at the middle of a shell, not at the sand. */
export const TOUCH = 0.2
/** Sand below the shells, where the crab walks up and down. */
const FRONT = 0.95

export interface Size {
  columns: number
  rows: number
}
export interface Nook {
  x: number
  z: number
}

export const nookOf = (square: number, { columns, rows }: Size): Nook => ({
  x: (square % columns) - (columns - 1) / 2,
  z: Math.floor(square / columns) - (rows - 1) / 2,
})

export function squareAt({ x, z }: Nook, { columns, rows }: Size): number | null {
  const [column, row] = [Math.floor(x + columns / 2), Math.floor(z + rows / 2)]
  return column < 0 || row < 0 || column >= columns || row >= rows ? null : row * columns + column
}

export const crabHome = ({ rows }: Size): Nook => ({ x: 0, z: rows / 2 + FRONT / 2 - 0.05 })
/** The middle of the sand, and its size. */
export const beach = ({ columns, rows }: Size) => ({ z: (FRONT - EDGE) / 2, width: columns + EDGE * 2, depth: rows + EDGE + FRONT })

export function cornersOf(size: Size): readonly Point[] {
  const { z, width, depth } = beach(size)
  return [-1, 1].flatMap((sx) => [-1, 1].map((sz): Point => [(sx * width) / 2, 0, z + (sz * depth) / 2])).concat([[0, 0.9, z - depth / 2 + EDGE]])
}

/** A shell on its way to another square, `t` from 0 to 1. Two that swap pass on different sides. */
export function onTheWay(from: Nook, to: Nook, t: number): Nook & { y: number } {
  const [dx, dz] = [to.x - from.x, to.z - from.z]
  const far = Math.hypot(dx, dz) || 1
  const aside = Math.sin(Math.PI * t) * 0.5
  return { x: from.x + dx * t - (dz / far) * aside, y: Math.sin(Math.PI * t) * 0.65, z: from.z + dz * t + (dx / far) * aside }
}
