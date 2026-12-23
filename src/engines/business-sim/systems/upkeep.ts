/**
 * Places that need tidying now and then, used or not. `upkeep.<id>` is the tick the job is due, and is
 * dropped while the job waits, so the next gap starts when it has been done.
 */
import type { FacilityDef, Pack } from '../content/schema'
import { needsUpkeep, upkeepKey as taskKey } from '../core/outdoors'
import { randomInt } from '../core/rng'
import type { World } from '../core/types'
import { facility, type Ctx } from './context'
import { openTask } from './tasks'

/** Whether its places are not to be offered just now. */
export const isShut = (world: World, pack: Pack, id: string): boolean =>
  pack.facilities.some((f) => f.id === id && f.upkeep?.closes) && needsUpkeep(world, id)

export function updateUpkeep(ctx: Ctx): void {
  for (const f of ctx.pack.facilities) if (f.upkeep && facility(ctx.world, f.id).unlocked) tend(ctx, f.id, f.upkeep)
}

function tend(ctx: Ctx, id: string, { task, everyTicks }: NonNullable<FacilityDef['upkeep']>): void {
  const { world } = ctx
  if (needsUpkeep(world, id)) return
  const clock = `upkeep.${id}`
  const due = world.counters[clock]
  // Between 75% and 125% of the usual gap.
  if (due === undefined) world.counters[clock] = world.tick + Math.max(1, Math.floor((everyTicks * (75 + randomInt(world, 51))) / 100))
  else if (world.tick >= due) {
    delete world.counters[clock]
    openTask(ctx, { key: taskKey(id), defId: task, facilityId: id })
  }
}
