/**
 * Places where something grows: job, wait, job, wait, then in bloom for a while, then round again.
 * Nothing ever dies. `grow.<id>` is the step and the phase as one number, and `growAt.<id>` the tick
 * the wait or the bloom ends.
 */
import type { FacilityDef, Pack } from '../content/schema'
import { grownKey, growKey as stateKey, PHASES, readGrowing, type Growing } from '../core/outdoors'
import type { Task, World } from '../core/types'
import { count, facility, type Ctx } from './context'
import { openTask } from './tasks'

type Grows = NonNullable<FacilityDef['grows']>

/** All growing places together add no more than this, and with decorating never more than `MOST`. */
const MOST_BLOOM = 25
const MOST = 40

const taskKey = (id: string): string => `grow:${id}`
const untilKey = (id: string): string => `growAt.${id}`

const read = (world: World, id: string, grows: Grows): Growing => readGrowing(world, id, grows.steps.length)

const write = (world: World, id: string, { step, phase }: Growing): void =>
  void (world.counters[stateKey(id)] = step * PHASES.length + PHASES.indexOf(phase))

/** How far along the place is, or undefined when nothing grows there or it is not open yet. */
export function growOf(world: World, pack: Pack, id: string): Growing | undefined {
  const grows = pack.facilities.find((f) => f.id === id)?.grows
  return grows && world.counters[stateKey(id)] !== undefined ? read(world, id, grows) : undefined
}

export function updateGrowing(ctx: Ctx): void {
  for (const f of ctx.pack.facilities) if (f.grows && facility(ctx.world, f.id).unlocked) tend(ctx, f.id, f.grows)
}

function tend(ctx: Ctx, id: string, grows: Grows): void {
  const { world } = ctx
  let now = read(world, id, grows)
  if (now.phase !== 'need' && world.tick >= (world.counters[untilKey(id)] ?? 0)) now = next(world, id, grows, now)
  write(world, id, now)
  if (now.phase === 'need') openTask(ctx, { key: taskKey(id), defId: grows.steps[now.step].task, facilityId: id })
  if (now.phase === 'need') delete world.counters[untilKey(id)]
}

/** What follows a wait or a bloom that is over. */
function next(world: World, id: string, grows: Grows, { step, phase }: Growing): Growing {
  if (phase === 'bloom') {
    const again = grows.steps.findIndex((s) => s.task === grows.again)
    return { step: again < 0 ? grows.steps.length - 1 : again, phase: 'need' }
  }
  if (step + 1 < grows.steps.length) return { step: step + 1, phase: 'need' }
  world.counters[untilKey(id)] = world.tick + grows.lasts
  count(world, 'bloomed')
  // So that a prop can tell a thirsty flower from a young one.
  world.counters[grownKey(id)] = 1
  return { step, phase: 'bloom' }
}

/** Call when a job has been completed: a step's job starts its wait. */
export function stepDone({ world, pack }: Ctx, task: Task): void {
  const grows = pack.facilities.find((f) => f.id === task.facilityId)?.grows
  if (!grows || task.key !== taskKey(task.facilityId)) return
  const { step, phase } = read(world, task.facilityId, grows)
  if (phase !== 'need') return
  write(world, task.facilityId, { step, phase: 'wait' })
  world.counters[untilKey(task.facilityId)] = world.tick + grows.steps[step].ticks
}

/** Percent more on payments for what is in bloom now. */
export function bloomPercent(world: World, pack: Pack): number {
  const sum = pack.facilities.reduce((n, f) => n + (growOf(world, pack, f.id)?.phase === 'bloom' ? f.grows!.bonus : 0), 0)
  return Math.min(MOST_BLOOM, sum)
}

/** Decorating and bloom together. Bloom never takes away from a decorating bonus that is higher already. */
export const totalPercent = (decor: number, bloom: number): number =>
  bloom === 0 ? decor : Math.max(decor, Math.min(MOST, decor + bloom))
