import type { Visit, World } from './types'

/**
 * A visit counted before its end is marked by a counter while it lasts, because the shape of a save may
 * not change.
 */
export const SCORED = 'scored.'
export const scoredKey = (v: Visit): string => `${SCORED}${v.id}`
export const isScored = (world: World, v: Visit): boolean => scoredKey(v) in world.counters
