/** Where the board and the three waiting blocks lie, and where a dragged block goes. One square is one unit. */
import { frame, type Point } from '../../../platform/three/camera'
import { HAND } from '../engine/game'
import type { Shape } from '../engine/shapes'

/** Steeper than usual: dragging feels right when up on the screen is nearly up on the board. */
export const TILT = (74 * Math.PI) / 180
export const RIM = 0.4
/** Blocks wait at this size. */
export const WAITING = 0.52
const GAP = 0.35
/** Room for one waiting block, the longest bar included. */
const NOOK = 5 * WAITING + 0.3
const HEADROOM = 0.5

export interface Nook {
  x: number
  z: number
}

export interface Plan {
  nooks: readonly Nook[]
  /** Half the width and height of the space for one waiting block. */
  half: { x: number; z: number }
  /** The lowest edge of everything, towards the player. */
  bottom: number
  corners: readonly Point[]
}

function planFor(size: number, beside: boolean): Plan {
  const edge = size / 2 + RIM
  const room = Math.max(NOOK, (size + RIM * 2) / HAND)
  const line = Array.from({ length: HAND }, (_, i) => (i - (HAND - 1) / 2) * room)
  const middle = edge + GAP + NOOK / 2
  const far = edge + GAP + NOOK
  const [right, bottom] = beside ? [far, edge] : [edge, far]
  return {
    nooks: line.map((at) => (beside ? { x: middle, z: at } : { x: at, z: middle })),
    half: beside ? { x: NOOK / 2, z: room / 2 } : { x: room / 2, z: NOOK / 2 },
    bottom,
    corners: [-edge, right].flatMap((x) => [-edge, bottom].flatMap((z) => [0, HEADROOM].map((y): Point => [x, y, z]))),
  }
}

/** The blocks wait below or beside the board, whichever leaves the board bigger. */
export function arrange(size: number, aspect: number): Plan {
  const [below, beside] = [false, true].map((b) => planFor(size, b))
  return frame(below.corners, aspect, TILT).distance <= frame(beside.corners, aspect, TILT).distance ? below : beside
}

export function nookAt(plan: Plan, x: number, z: number): number | null {
  const i = plan.nooks.findIndex((n) => Math.abs(x - n.x) <= plan.half.x && Math.abs(z - n.z) <= plan.half.z)
  return i < 0 ? null : i
}

/** How far a block floats above the finger that drags it. */
const LIFT = 1.3

/**
 * The middle of a dragged block. It floats above a finger, so the hand does not hide it, and comes
 * down to it near the bottom of the screen, so the lowest row stays in reach.
 */
export function heldAt(finger: Nook, shape: Shape, plan: Plan, touch: boolean): Nook {
  if (!touch) return finger
  const room = Math.min(1, Math.max(0, (plan.bottom - finger.z) / (LIFT * 2)))
  return { x: finger.x, z: finger.z - room * (LIFT + shape.h / 2) }
}

/** The middle of a block whose box starts at column x, row y. */
export const middleOf = (shape: Shape, x: number, y: number, size: number): Nook => ({
  x: x + shape.w / 2 - size / 2,
  z: y + shape.h / 2 - size / 2,
})

/** How far away a place may be and still pull the block in. */
const PULL = 0.95

/** The nearest place a block fits, if it is near enough. */
export function snap<T extends { x: number; y: number }>(held: Nook, shape: Shape, size: number, places: readonly T[]): T | null {
  let best: T | null = null
  let nearest = PULL
  for (const place of places) {
    const at = middleOf(shape, place.x, place.y, size)
    const far = Math.sqrt((at.x - held.x) ** 2 + (at.z - held.z) ** 2)
    if (far < nearest) [best, nearest] = [place, far]
  }
  return best
}
