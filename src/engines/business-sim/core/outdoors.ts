/** A place's upkeep job waiting is found by its key. */
import type { World } from './types'

export const upkeepKey = (id: string): string => `upkeep:${id}`
export const needsUpkeep = (world: World, id: string): boolean => world.tasks.some((t) => t.key === upkeepKey(id))
