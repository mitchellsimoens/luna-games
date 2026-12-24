/**
 * Reading what is kept about places that need tidying and places where things grow. A job waiting is
 * found by its key. `grow.<id>` is the step and the phase as one number.
 */
import type { World } from './types'

export const PHASES = ['need', 'wait', 'bloom'] as const
export interface Growing {
  step: number
  phase: (typeof PHASES)[number]
}

export const upkeepKey = (id: string): string => `upkeep:${id}`
export const needsUpkeep = (world: World, id: string): boolean => world.tasks.some((t) => t.key === upkeepKey(id))

export const growKey = (id: string): string => `grow.${id}`
/** There once the place has been in bloom. */
export const grownKey = (id: string): string => `grown.${id}`

export function readGrowing(world: World, id: string, steps: number): Growing {
  const n = world.counters[growKey(id)] ?? 0
  const step = Math.floor(n / PHASES.length)
  // A pack may have lost steps since the save was made.
  return step < steps ? { step, phase: PHASES[n % PHASES.length] } : { step: 0, phase: 'need' }
}
