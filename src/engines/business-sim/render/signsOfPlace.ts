import type { Pack } from '../content/schema'
import { grownKey, growKey, needsUpkeep, readGrowing } from '../core/outdoors'
import type { World } from '../core/types'
import type { PlaceSigns } from './kit'

/** What a place's prop should show besides what the save says of the facility itself. */
export function placeSigns(world: World, pack: Pack, id: string): PlaceSigns {
  const steps = pack.facilities.find((f) => f.id === id)?.grows?.steps.length
  const growing = steps !== undefined && world.counters[growKey(id)] !== undefined
  const again = grownKey(id) in world.counters ? { again: true } : {}
  return { untidy: needsUpkeep(world, id), grow: growing ? { ...readGrowing(world, id, steps), ...again } : undefined }
}
