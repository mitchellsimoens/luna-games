import type { Stage } from '../content/schema'
import { randomInt, weightedIndex } from '../core/rng'
import type { Task, Visit, World } from '../core/types'
import { wantKey, wantsOf, WANTS } from '../core/wants'
import { count, type Ctx } from './context'

/** Decides what this customer wants, from the things that are unlocked. */
export function placeOrder({ world }: Ctx, v: Visit, stage: Extract<Stage, { kind: 'order' }>): void {
  const options = stage.options.filter((o) => !o.needs || (world.levels[o.needs] ?? 0) > 0)
  const total = stage.min + randomInt(world, stage.max - stage.min + 1)
  const weights = options.map((o) => o.weight)
  for (let i = 0; i < total; i++) count(world, wantKey(v, options[weightedIndex(world, weights)].item))
}

/** What the customer pays: the set amount, plus the price of each thing they ordered. */
export function settleAmount(world: World, v: Visit, stage: Extract<Stage, { kind: 'settle' }>): number {
  const wants = wantsOf(world, v.id)
  return Object.entries(stage.prices).reduce((sum, [item, price]) => sum + price * (wants[item] ?? 0), stage.amount)
}

/** Counts what was just made for whoever ordered it. */
export function countMade(world: World, task: Task): void {
  for (const [item, qty] of Object.entries(wantsOf(world, task.visitId))) {
    count(world, 'made', qty)
    count(world, `made.${item}`, qty)
  }
}

/** Call when the visit is gone for good. */
export function forgetWants(world: World, v: Visit): void {
  for (const item of Object.keys(wantsOf(world, v.id))) delete world.counters[wantKey(v, item)]
}

/** Order counters whose visit is not in the save. There must be none. */
export function lostWants(world: World): string[] {
  const kept = new Set(world.visits.map((v) => v.id))
  return Object.keys(world.counters).filter((c) => c.startsWith(WANTS) && !kept.has(c.slice(WANTS.length).split('.')[0]))
}
