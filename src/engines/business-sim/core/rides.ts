import type { World } from './types'

export const RIDE_TICKS = 30
/** `lift.<actorId>` holds the tick a ride ends, because the shape of a save may not change. */
export const RIDE = 'lift.'

export const rideLeft = (world: World, actorId: string): number | null => {
  const end = world.counters[`${RIDE}${actorId}`]
  return end === undefined ? null : end - world.tick
}

/** Riders are seen waiting for a moment, then they are inside. */
export const insideLift = (world: World, actorId: string): boolean => {
  const left = rideLeft(world, actorId)
  return left !== null && left <= (RIDE_TICKS * 2) / 3
}
