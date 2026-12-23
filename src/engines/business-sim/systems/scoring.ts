import { footKey } from '../core/drivers'
import { isScored, scoredKey } from '../core/scored'
import type { Visit, World } from '../core/types'
import { count } from './context'
import { forgetWants } from './orders'

/** Customers with at least this share of patience left go home happy. */
const HAPPY_PERCENT = 40

/** What the mark of a scored visit says. */
const UNHAPPY = 1
const HAPPY = 2

/** Counts a visit as done, for its kind of customer too, and as happy when it is, unless a stage has done so already. Returns how it was counted. */
export function countDone(world: World, v: Visit): boolean {
  if (isScored(world, v)) return wasHappy(world, v)
  const happy = v.patience * 100 >= v.maxPatience * HAPPY_PERCENT
  count(world, 'visits.done')
  count(world, `visits.done.${v.archetype}`)
  if (happy) count(world, 'visits.happy')
  return happy
}

/** Counts a visit that is not over yet, and remembers how. */
export function score(world: World, v: Visit): void {
  world.counters[scoredKey(v)] = countDone(world, v) ? HAPPY : UNHAPPY
}

/** How a scored visit was counted. False when it has not been. */
export const wasHappy = (world: World, v: Visit): boolean => world.counters[scoredKey(v)] === HAPPY

/** Call when the visit is gone for good. */
export function forget(world: World, v: Visit): void {
  delete world.counters[scoredKey(v)]
  delete world.counters[footKey(v.id)]
  forgetWants(world, v)
}
