import { effectivePack, partOf, styleOf } from '../content/layouts'
import type { Pack } from '../content/schema'
import type { Command, World } from '../core/types'
import { moneyOrder } from './cash'
import { findTask, player, taskDef } from './context'
import { optionState, spotOpen } from './decor'
import { quote } from './economy'
import { blockedFor } from './tasks'

export interface Policy {
  /** Upgrade ids in the order to buy them. Repeat an id to buy more levels. */
  shoppingList: readonly string[]
  /** Does jobs by hand as well as shopping. */
  works: boolean
  /** Takes a new job only on ticks divisible by this, as somebody slower than a script would. */
  paceTicks?: number
  /** By upgrade id: the plan and style set to buy. The first of each when missing. */
  choices?: Readonly<Record<string, { plan?: number; set?: number }>>
  /** Changes a floor or a wall now and then, for free, until it has done so a few times. */
  decorates?: boolean
}

const CHANGES = 5

/** Swaps one surface of the first open spot between its first two choices, when both cost nothing. */
function freeChange(world: World, pack: Pack): Command[] {
  if ((world.counters.decorated ?? 0) >= CHANGES) return []
  for (const spot of pack.decorating?.spots.filter((s) => spotOpen(world, s)) ?? []) {
    for (const partId of spot.parts) {
      const option = styleOf(world, spot, partId, pack) === 1 ? 0 : 1
      if (partOf(pack, partId)!.paints !== 'prop' && optionState(world, pack, partId, option) === 'yours')
        return [{ type: 'decorate', spotId: spot.id, partId, option }]
    }
  }
  return []
}

/** A stand-in player for headless runs: does the most important job, buys the next thing it can afford. */
export function nextCommands(world: World, written: Pack, policy: Policy): Command[] {
  const pack = effectivePack(written, world.counters)
  const out: Command[] = []
  const bought = world.counters.bought ?? 0
  const target = policy.shoppingList[bought]
  const q = target ? quote(world, pack, target) : null
  if (q && !q.problem) out.push({ type: 'buy', upgradeId: q.upgrade.id, level: q.level, ...policy.choices?.[q.upgrade.id] })
  if (policy.decorates) out.push(...freeChange(world, pack))
  const me = player(world)
  if (!policy.works) return out
  const mine = findTask(world, me.taskId)
  if (mine) {
    const def = taskDef(pack, mine.defId)
    if (def.handsOn && mine.active && mine.progress >= def.ticks * 100) out.push({ type: 'finishTask', taskId: mine.id })
    return out
  }
  if (world.tick % (policy.paceTicks ?? 1) !== 0) return out
  const open = world.tasks
    .filter((t) => !t.ownerId && !blockedFor(world, pack, t, me))
    .sort((a, b) => taskDef(pack, b.defId).priority - taskDef(pack, a.defId).priority || a.createdTick - b.createdTick)
  const [next] = moneyOrder(world, open, q?.cost ?? null)
  if (next) out.push({ type: 'goToTask', taskId: next.id })
  return out
}
