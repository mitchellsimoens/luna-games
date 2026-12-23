import { effectivePack } from '../content/layouts'
import type { Pack } from '../content/schema'
import type { Task, World } from '../core/types'
import { findTask, player, taskDef } from '../systems/context'
import { canReachFrom } from '../systems/movement'
import { blockedFor, workSpot } from '../systems/tasks'
import type { CloseUps } from './closeUp'

/** The hands-on job the player has taken, whether still on the way or already at it. */
export function handsOnJob(world: World, pack: Pack): Task | null {
  const mine = findTask(world, player(world).taskId)
  return mine && taskDef(pack, mine.defId).handsOn ? mine : null
}

/** The job whose close-up should be showing. */
export function closeUpJob(world: World, pack: Pack, closeUps: CloseUps | undefined): Task | null {
  const mine = handsOnJob(world, pack)
  return mine?.active && closeUps?.[mine.defId] ? mine : null
}

/** The job the player could start from where they stand. None while they already have one of this sort. */
export function offeredJob(world: World, base: Pack): Task | null {
  const pack = effectivePack(base, world.counters)
  if (handsOnJob(world, pack)) return null
  const me = player(world)
  const priority = (t: Task) => taskDef(pack, t.defId).priority
  const near = world.tasks.filter(
    (t) => !t.ownerId && taskDef(pack, t.defId).handsOn && canReachFrom(me, workSpot(pack, t)) && !blockedFor(world, pack, t, me),
  )
  return near.sort((a, b) => priority(b) - priority(a) || a.createdTick - b.createdTick)[0] ?? null
}
