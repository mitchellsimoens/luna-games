import type { EndlessGoalDef, Pack } from '../content/schema'
import { randomInt } from '../core/rng'
import type { World } from '../core/types'
import { count, type Ctx } from './context'
import { currentGoal, post } from './economy'

/** Kept in counters, so the save keeps its shape. `GOAL` counts from 1 and is absent when none is running. */
const ROUND = 'endless.round'
const GOAL = 'endless.goal'
const FROM = 'endless.from'

export interface GoalNow {
  label: string
  have: number
  target: number
  reward: number
  endless: boolean
}

const owned = (world: World, def: EndlessGoalDef): boolean => def.needs.every((n) => world.levels[n])
const named = (label: string, target: number): string => label.replaceAll('{n}', String(target))

/** The saved goal, unless the pack no longer has it or no longer allows it. */
function running(world: World, pack: Pack): EndlessGoalDef | null {
  const def = pack.endlessGoals[(world.counters[GOAL] ?? 0) - 1]
  return def && owned(world, def) ? def : null
}

/** Grows once each time round. */
function targetOf(world: World, pack: Pack, def: EndlessGoalDef): number {
  const times = Math.floor((world.counters[ROUND] ?? 0) / (pack.endlessLap ?? pack.endlessGoals.length))
  return Math.min(def.most, def.target + def.grow * times)
}

const progress = (world: World, def: EndlessGoalDef): number =>
  Math.max(0, (world.counters[def.counter] ?? 0) - (world.counters[FROM] ?? 0))

function stop(world: World): void {
  delete world.counters[GOAL]
  delete world.counters[FROM]
}

/** Picks what comes next, avoiding the one just done when there is any other. */
function pick({ world, pack }: Ctx, done: EndlessGoalDef | null): void {
  const open = pack.endlessGoals.filter((def) => owned(world, def))
  const others = open.filter((def) => def !== done)
  const choices = others.length > 0 ? others : open
  if (choices.length === 0) return
  const def = choices[randomInt(world, choices.length)]
  world.counters[GOAL] = pack.endlessGoals.indexOf(def) + 1
  world.counters[FROM] = world.counters[def.counter] ?? 0
}

/** Once every handmade goal is done, there is always another one to reach. New handmade goals stop none that is running. */
export function updateEndless(ctx: Ctx): void {
  const { world, pack, events } = ctx
  if (pack.endlessGoals.length === 0) return
  const def = running(world, pack)
  if (!def) {
    if (currentGoal(world, pack)) return
    stop(world)
    return pick(ctx, null)
  }
  const target = targetOf(world, pack, def)
  if (progress(world, def) < target) return
  const label = named(def.label, target)
  post(world, `endless:${world.counters[ROUND] ?? 0}`, def.reward, label)
  count(world, ROUND)
  stop(world)
  events.push({ type: 'extraGoalDone', label, reward: def.reward })
  pick(ctx, def)
}

/** The running endless goal, shown once no handmade one is open. */
export function endlessNow(world: World, pack: Pack): GoalNow | null {
  const def = running(world, pack)
  if (!def) return null
  const target = targetOf(world, pack, def)
  const have = Math.min(progress(world, def), target)
  return { label: named(def.label, target), have, target, reward: def.reward, endless: true }
}

/** The one goal to show, handmade or endless. */
export function goalNow(world: World, pack: Pack): GoalNow | null {
  const goal = currentGoal(world, pack)
  if (!goal) return endlessNow(world, pack)
  const { target, reward } = goal
  const have = Math.min(world.counters[goal.counter] ?? 0, target)
  return { label: named(goal.label, target), have, target, reward, endless: false }
}
