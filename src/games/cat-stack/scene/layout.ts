import type { Point } from '../../../platform/three/camera'
import { COLUMNS, ROWS } from '../engine/match'

/**
 * The frame stands upright: x to the right, y up, z towards the player, the board around 0,0.
 * The shared camera looks down at a table, so the whole scene is laid on its back for it.
 */
export const LAY_DOWN: readonly [number, number, number] = [-Math.PI / 2, 0, 0]
/** A little past straight above: the player looks slightly down on the standing frame. */
export const TILT = (97 * Math.PI) / 180

export const RIM = 0.3
/** Where a cat waits above the board. */
export const WAIT_Y = ROWS / 2 + 0.75
export const FOOT_Y = -ROWS / 2 - RIM - 0.4

/** From the standing frame to the table the camera knows. */
export const onTable = ([x, y, z]: Point): Point => [x, z, -y]

export const columnX = (column: number): number => column - (COLUMNS - 1) / 2
export const home = (square: number): [x: number, y: number] => [columnX(square % COLUMNS), (ROWS - 1) / 2 - Math.floor(square / COLUMNS)]

/** How far outside the frame a finger still counts. */
const BESIDE = 0.7

/** The column under a point on the front of the board, or null outside it. The waiting cat's row counts. */
export function columnAt(x: number, y = 0): number | null {
  if (!(Math.abs(x) <= COLUMNS / 2 + BESIDE && y <= WAIT_Y + BESIDE && y >= FOOT_Y - BESIDE)) return null
  return Math.min(COLUMNS - 1, Math.max(0, Math.floor(x + COLUMNS / 2)))
}

/** What must be on screen. */
export const CORNERS: readonly Point[] = [-1, 1].flatMap((side) =>
  [WAIT_Y + 0.6, FOOT_Y].map((y) => onTable([side * (COLUMNS / 2 + RIM), y, 0.3])),
)

const GRAVITY = 42
/** Heights of the bounces after a fall of one square. They grow with the fall, up to a limit. */
const BOUNCES = [0.09, 0.025]

export const fallSeconds = (height: number): number => Math.sqrt((2 * height) / GRAVITY)

/** How far above its place a cat is, `t` seconds after it was let go `height` squares up. */
export function heightAt(t: number, height: number): number {
  let since = t - fallSeconds(height)
  if (since < 0) return height - (GRAVITY * t * t) / 2
  for (const part of BOUNCES) {
    const top = part * Math.min(height, 4)
    const half = fallSeconds(top)
    if (since < 2 * half) return top - (GRAVITY * (since - half) ** 2) / 2
    since -= 2 * half
  }
  return 0
}
