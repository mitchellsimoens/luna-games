import { levelAt } from '../content/levels'
import type { Pack } from '../content/schema'
import { TICKS_PER_SECOND, type Actor, type BlockReason, type Task, type World } from '../core/types'
import { actor, count, facility, facilityDef, findTask, findVisit, newId, taskDef, type Ctx } from './context'
import { countMade } from './orders'
import { addTo, available, carried, carriedTotal, findOutput, freeSpace, isEndless, pickupAllowance, stockDef } from './stock'
import { carryLimit, statBonus } from './stats'

const LEASE_TICKS = 60 * TICKS_PER_SECOND

type NewTask = Pick<Task, 'key' | 'defId' | 'facilityId'> & Partial<Pick<Task, 'slotIndex' | 'visitId' | 'item'>>

/** Adds a job unless the same one is already open. Returns the open job either way. */
export function openTask(ctx: Pick<Ctx, 'world'>, input: NewTask): Task {
  const { world } = ctx
  const existing = world.tasks.find((t) => t.key === input.key)
  if (existing) return existing
  const task: Task = {
    id: newId(world, 't'),
    slotIndex: null,
    visitId: null,
    item: null,
    ...input,
    createdTick: world.tick,
    ownerId: null,
    active: false,
    leaseUntil: 0,
    progress: 0,
    sourceId: null,
    intoId: null,
    retryTick: 0,
  }
  world.tasks.push(task)
  return task
}

/** What the worker must be holding: the task's own needs, or the item being restocked. */
export function handNeeds(pack: Pack, task: Task): Array<{ item: string; qty: number }> {
  if (task.item) return [{ item: task.item, qty: 1 }]
  return taskDef(pack, task.defId).needs.filter((n) => n.from === 'hands')
}

/** For a refill job, the place that supplies the shelf. Null for every other job. */
export const supplyFor = (pack: Pack, task: Task): string | null =>
  (task.item && stockDef(pack, task.facilityId, task.item)?.restock?.from) || null

/** The first hand-carried need this actor is short of. */
export const missingNeed = (pack: Pack, task: Task, a: Actor) =>
  handNeeds(pack, task).find((n) => carried(a, n.item) < n.qty)

/** Where to fetch a hand-carried item. A refill always comes from that shelf's own supply. */
export function findSource(world: World, pack: Pack, task: Task, item: string, qty: number): string | null {
  if (pickupAllowance(world, pack, item) < qty) return null
  const supply = supplyFor(pack, task)
  if (supply) return available(world, pack, supply, item) >= qty ? supply : null
  const stocked = pack.facilities.filter((f) => available(world, pack, f.id, item) >= qty)
  // A shelf on the job's own level saves a ride there and back.
  const level = levelAt(pack, facilityDef(pack, task.facilityId).work)
  return (stocked.find((f) => levelAt(pack, f.work) === level) ?? stocked[0])?.id ?? null
}

/** Why this actor could not do the task right now, or null when they could. */
export function blockedFor(world: World, pack: Pack, task: Task, a: Actor): BlockReason | null {
  const def = taskDef(pack, task.defId)
  // Stock already promised to this very task still counts as available to whoever takes it over.
  const free: Task[] = world.tasks
  const view: World = task.ownerId ? { ...world, tasks: free.map((t) => (t === task ? { ...t, ownerId: null } : t)) } : world
  for (const n of def.needs)
    if (n.from === 'facility' && available(view, pack, task.facilityId, n.item) < n.qty) return 'noStock'
  const missing = missingNeed(pack, task, a)
  if (missing && !findSource(view, pack, task, missing.item, missing.qty)) return 'noStock'
  if (def.makes && !findOutput(view, pack, def.makes.into, def.makes.item, def.makes.qty)) return 'outputFull'
  return null
}

/** Takes the task, along with the stock and shelf space it will need. Check `blockedFor` first. */
export function claim(ctx: Ctx, task: Task, a: Actor): void {
  const { world, pack } = ctx
  if (a.taskId) release(ctx, a)
  if (task.ownerId) release(ctx, actor(world, task.ownerId))
  const def = taskDef(pack, task.defId)
  const missing = missingNeed(pack, task, a)
  task.sourceId = missing ? findSource(world, pack, task, missing.item, missing.qty) : null
  task.intoId = def.makes ? findOutput(world, pack, def.makes.into, def.makes.item, def.makes.qty) : null
  task.ownerId = a.id
  task.active = false
  task.progress = 0
  task.leaseUntil = world.tick + LEASE_TICKS
  a.taskId = task.id
}

/** Lets go of whatever this actor is doing. Progress is lost; nothing is used up. */
export function release(ctx: Ctx, a: Actor): void {
  const task = findTask(ctx.world, a.taskId)
  a.taskId = null
  a.dest = null
  if (!task || task.ownerId !== a.id) return
  task.ownerId = null
  task.active = false
  task.progress = 0
  task.sourceId = null
  task.intoId = null
}

/** Removes a job for good, for example when its customer leaves. */
export function cancelTask(ctx: Ctx, task: Task): void {
  if (task.ownerId) release(ctx, actor(ctx.world, task.ownerId))
  ctx.world.tasks = ctx.world.tasks.filter((t) => t !== task)
}

/** Picks up what the task needs, plus spares when the supply is endless. */
export function collect(ctx: Ctx, task: Task, a: Actor): boolean {
  const { world, pack } = ctx
  const need = missingNeed(pack, task, a)
  const sourceId = task.sourceId
  if (!need || !sourceId) return !need
  for (const item of Object.keys(a.carry)) if (item !== need.item && isEndless(pack, item)) delete a.carry[item]
  // This task's own promise is about to be kept.
  task.sourceId = null
  const space = carryLimit(world, pack, a) - carriedTotal(a)
  const endless = available(world, pack, sourceId, need.item) === Number.MAX_SAFE_INTEGER
  const useful = task.item ? freeSpace(world, pack, task.facilityId, task.item) : space
  const qty = endless ? Math.max(Math.min(space, useful), need.qty) : need.qty - carried(a, need.item)
  if (qty > space || available(world, pack, sourceId, need.item) < qty) return false
  if (!endless) addTo(facility(world, sourceId).stock, need.item, -qty)
  addTo(a.carry, need.item, qty)
  return true
}

/** Advances active work. Returns true when the task finished this tick. */
export function work(ctx: Ctx, task: Task): boolean {
  const def = taskDef(ctx.pack, task.defId)
  task.active = true
  task.progress += 100 + statBonus(ctx.world, ctx.pack, 'workSpeed')
  // Work done by hand waits, full, for the word that it is finished.
  if (def.handsOn) task.progress = Math.min(task.progress, def.ticks * 100)
  return !def.handsOn && task.progress >= def.ticks * 100
}

/** Applies every effect of a finished task at once, then removes it so it cannot finish twice. */
export function complete(ctx: Ctx, task: Task, a: Actor): void {
  const { world, pack, events } = ctx
  const def = taskDef(pack, task.defId)
  const place = facility(world, task.facilityId)
  if (task.item) {
    const qty = Math.min(carried(a, task.item), freeSpace(world, pack, place.id, task.item))
    addTo(a.carry, task.item, -qty)
    addTo(place.stock, task.item, qty)
  }
  const visit = findVisit(world, task.visitId)
  for (const n of def.needs) {
    addTo(n.from === 'hands' ? a.carry : place.stock, n.item, -n.qty)
    if (visit && visit.owed[n.item]) addTo(visit.owed, n.item, -n.qty)
  }
  if (def.makes && task.intoId) {
    addTo(facility(world, task.intoId).stock, def.makes.item, def.makes.qty)
    if (visit) addTo(visit.owed, def.makes.item, def.makes.qty)
  }
  if (def.handsOn) countMade(world, task)
  if (task.slotIndex !== null) place.slots[task.slotIndex] = 'free'
  a.taskId = null
  a.dest = null
  world.tasks = world.tasks.filter((t) => t !== task)
  count(world, `task.${def.id}`)
  events.push({ type: 'taskDone', taskId: task.id, defId: def.id, facilityId: place.id })
}

/** Opens a delivery job for every shelf that is running low. */
export function openRestocks(ctx: Ctx): void {
  const { world, pack } = ctx
  for (const f of pack.facilities) {
    const state = facility(world, f.id)
    if (!state.unlocked) continue
    for (const s of f.stock)
      if (s.restock && (state.stock[s.item] ?? 0) <= s.restock.lowAt)
        openTask(ctx, { key: `restock:${f.id}:${s.item}`, defId: s.restock.task, facilityId: f.id, item: s.item })
  }
}

export const workSpot = (pack: Pack, task: Task) => facilityDef(pack, task.facilityId).work
