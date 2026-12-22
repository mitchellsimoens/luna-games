import type { Pack } from '../content/schema'
import type { Command, World } from '../core/types'
import { player, taskDef } from './context'
import { quote } from './economy'
import { blockedFor } from './tasks'

export interface Policy {
  /** Upgrade ids in the order to buy them. Repeat an id to buy more levels. */
  shoppingList: readonly string[]
  /** Does jobs by hand as well as shopping. */
  works: boolean
}

/** A stand-in player for headless runs: does the most important job, buys the next thing it can afford. */
export function nextCommands(world: World, pack: Pack, policy: Policy): Command[] {
  const out: Command[] = []
  const bought = world.counters.bought ?? 0
  const target = policy.shoppingList[bought]
  const q = target ? quote(world, pack, target) : null
  if (q && !q.problem) out.push({ type: 'buy', upgradeId: q.upgrade.id, level: q.level })
  const me = player(world)
  if (!policy.works || me.taskId) return out
  const open = world.tasks
    .filter((t) => !t.ownerId && !blockedFor(world, pack, t, me))
    .sort((a, b) => taskDef(pack, b.defId).priority - taskDef(pack, a.defId).priority || a.createdTick - b.createdTick)
  if (open[0]) out.push({ type: 'goToTask', taskId: open[0].id })
  return out
}
