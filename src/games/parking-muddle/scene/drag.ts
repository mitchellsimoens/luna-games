import { isOut, reach, type Lot, type Move } from '../engine/lot'
import { along, carAt, type Nook } from './layout'

/** A car under a finger. */
export interface Holding {
  /** Where everybody stood when it was taken. If that changes, the car is let go. */
  lot: Lot
  car: number
  pointer: number
  /** Where along its way the finger took it. */
  grab: number
  /** How far it is from its place, in squares. */
  off: number
  back: number
  forward: number
  moved: boolean
  bumped: boolean
}

/** Less than this is a tap, not a drag. */
const TAP = 0.15
/** How far a car gives way when pushed against something, and when that counts as a bump. */
const [GIVE, BUMP] = [0.07, 0.4]

export function take(lot: Lot, at: Nook, pointer: number): Holding | null {
  const car = carAt(lot, at)
  return car === null ? null : { lot, car, pointer, grab: along(lot[car], at), off: 0, ...reach(lot, car), moved: false, bumped: false }
}

export function pull(held: Holding, at: Nook): Holding {
  const { lot, car, back, forward } = held
  const wish = along(lot[car], at) - held.grab
  const off = Math.min(forward + GIVE, Math.max(-back - GIVE, wish))
  // Nobody bumps into an open exit.
  const leaving = car === 0 && wish > 0 && isOut([{ ...lot[0], x: lot[0].x + forward }])
  return { ...held, off, bumped: !leaving && Math.abs(wish - off) > BUMP, moved: held.moved || Math.abs(wish) > TAP }
}

/** The move a finger made, or null for a tap: small fingers wobble. */
export function release(held: Holding): Move | null {
  const by = Math.min(held.forward, Math.max(-held.back, Math.round(held.off)))
  return held.moved && by !== 0 ? { car: held.car, by } : null
}
