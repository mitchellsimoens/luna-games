import type { ArchetypeDef, Pack, Stage } from '../content/schema'
import { tileCentre } from '../core/grid'
import { randomInt, weightedIndex } from '../core/rng'
import type { Actor, Task, Visit, World } from '../core/types'
import { actor, count, facility, facilityDef, findTask, findVisit, newId, type Ctx } from './context'
import { post } from './economy'
import { isAt, walk } from './movement'
import { statBonus } from './stats'
import { available, discardUnowed, stockDef } from './stock'
import { cancelTask, openTask } from './tasks'

const RETRY_SPAWN_TICKS = 20
/** Customers with at least this share of patience left go home happy. */
export const HAPPY_PERCENT = 40

const archetype = (pack: Pack, id: string): ArchetypeDef => pack.archetypes.find((a) => a.id === id)!
export const currentStage = (pack: Pack, v: Visit): Stage | undefined => archetype(pack, v.archetype).stages[v.stage]

const firstQueue = (a: ArchetypeDef): string => (a.stages[0].kind === 'queue' ? a.stages[0].queue : '')

export function spawnCustomers(ctx: Ctx): void {
  const { world, pack } = ctx
  if (world.tick < world.nextSpawnTick) return
  const { everyTicks, maxCustomers } = pack.arrivals
  const roomy = pack.archetypes.filter((a) => {
    const queue = pack.queues.find((q) => q.id === firstQueue(a))!
    return world.queues[queue.id].length < queue.slots.length
  })
  if (roomy.length === 0 || world.visits.length >= maxCustomers) {
    world.nextSpawnTick = world.tick + RETRY_SPAWN_TICKS
    return
  }
  const kind = roomy[weightedIndex(world, roomy.map((a) => a.weight))]
  const every = Math.floor((everyTicks * 100) / (100 + statBonus(world, pack, 'arrivals')))
  // Between 75% and 125% of the usual gap.
  world.nextSpawnTick = world.tick + Math.max(1, Math.floor((every * (75 + randomInt(world, 51))) / 100))

  const customer: Actor = {
    id: newId(world, 'a'),
    kind: 'customer',
    role: null,
    look: kind.looks[randomInt(world, kind.looks.length)],
    pos: tileCentre(pack.map.entrance),
    facing: { x: 0, y: -1000 },
    dest: null,
    step: null,
    steer: { x: 0, y: 0 },
    carry: {},
    taskId: null,
  }
  const visit: Visit = {
    id: newId(world, 'v'),
    actorId: customer.id,
    archetype: kind.id,
    status: 'active',
    stage: 0,
    timer: 0,
    patience: kind.patienceTicks,
    maxPatience: kind.patienceTicks,
    queueId: null,
    slot: null,
    taskId: null,
    owed: {},
  }
  world.actors.push(customer)
  world.visits.push(visit)
  ctx.events.push({ type: 'arrived', visitId: visit.id })
  enterStage(ctx, visit)
}

function leaveQueue(world: World, v: Visit): void {
  if (!v.queueId) return
  world.queues[v.queueId] = world.queues[v.queueId].filter((id) => id !== v.id)
  v.queueId = null
}

function tryReserve(ctx: Ctx, v: Visit, tag: string): boolean {
  if (v.slot) return true
  for (const f of ctx.pack.facilities) {
    if (!f.tags.includes(tag)) continue
    const state = facility(ctx.world, f.id)
    const index = state.unlocked ? state.slots.indexOf('free') : -1
    if (index < 0) continue
    state.slots[index] = 'reserved'
    v.slot = { facilityId: f.id, index }
    return true
  }
  return false
}

function vacate(ctx: Ctx, v: Visit, task: string | undefined): void {
  if (!v.slot) return
  const { facilityId, index } = v.slot
  facility(ctx.world, facilityId).slots[index] = task ? 'blocked' : 'free'
  if (task) openTask(ctx, { key: `slot:${facilityId}:${index}`, defId: task, facilityId, slotIndex: index })
  v.slot = null
}

/** Where a stage's work happens: the reserved place, or the least busy open facility with the tag. */
function workplace(ctx: Ctx, v: Visit, at: string): string {
  if (at === 'slot') return v.slot!.facilityId
  const { world, pack } = ctx
  const load = (id: string) => world.tasks.filter((t) => t.facilityId === id).length
  const open = pack.facilities.filter((f) => f.tags.includes(at) && facility(world, f.id).unlocked)
  return open.reduce((best, f) => (load(f.id) < load(best.id) ? f : best)).id
}

function choose(ctx: Ctx, stage: Extract<Stage, { kind: 'choose' }>): string {
  const { world, pack } = ctx
  const offered = stage.options.filter(
    // Endless supplies are for refilling; customers are only offered what is out on a shelf.
    ({ inStock }) =>
      !inStock ||
      pack.facilities.some((f) => !stockDef(pack, f.id, inStock)?.infinite && available(world, pack, f.id, inStock) > 0),
  )
  return offered[weightedIndex(world, offered.map((o) => o.weight))].goto
}

const stageIndex = (pack: Pack, v: Visit, id: string): number =>
  archetype(pack, v.archetype).stages.findIndex((s) => s.id === id)

function advance(ctx: Ctx, v: Visit): void {
  const stage = currentStage(ctx.pack, v)
  v.stage = stage && 'goto' in stage && stage.goto ? stageIndex(ctx.pack, v, stage.goto) : v.stage + 1
  enterStage(ctx, v)
}

/** Starts a stage. Instant stages (paying, choosing, leaving a place) run straight on to the next. */
function enterStage(ctx: Ctx, v: Visit): void {
  const { world, pack, events } = ctx
  const stage = currentStage(pack, v)
  if (!stage || stage.kind === 'leave') return finish(ctx, v)
  switch (stage.kind) {
    case 'queue':
      v.queueId = stage.queue
      world.queues[stage.queue].push(v.id)
      return
    case 'reserve':
      if (tryReserve(ctx, v, stage.tag)) advance(ctx, v)
      return
    case 'walk':
      leaveQueue(world, v)
      return
    case 'task':
      v.taskId = openTask(ctx, {
        key: `visit:${v.id}:${stage.id}`,
        defId: stage.task,
        facilityId: workplace(ctx, v, stage.at),
        visitId: v.id,
      }).id
      return
    case 'wait':
      v.timer = 0
      return
    case 'settle': {
      const id = `pay:${v.id}:${stage.id}`
      post(world, id, stage.amount, stage.reason)
      count(world, 'earned', stage.amount)
      events.push({ type: 'paid', id, amount: stage.amount, at: { ...actor(world, v.actorId).pos } })
      return advance(ctx, v)
    }
    case 'choose':
      v.stage = stageIndex(pack, v, choose(ctx, stage))
      return enterStage(ctx, v)
    case 'release':
      vacate(ctx, v, stage.task)
      return advance(ctx, v)
  }
}

/** Called when a task belonging to a visit has been completed. */
export function taskFinished(ctx: Ctx, task: Task): void {
  const visit = findVisit(ctx.world, task.visitId)
  if (!visit || visit.taskId !== task.id) return
  visit.taskId = null
  advance(ctx, visit)
}

function startLeaving(ctx: Ctx, v: Visit): void {
  leaveQueue(ctx.world, v)
  vacate(ctx, v, undefined)
  v.status = 'leaving'
}

function finish(ctx: Ctx, v: Visit): void {
  const happy = v.patience * 100 >= v.maxPatience * HAPPY_PERCENT
  startLeaving(ctx, v)
  count(ctx.world, 'visits.done')
  if (happy) count(ctx.world, 'visits.happy')
  ctx.events.push({ type: 'left', visitId: v.id, happy })
}

function giveUp(ctx: Ctx, v: Visit): void {
  const task = findTask(ctx.world, v.taskId)
  if (task) cancelTask(ctx, task)
  v.taskId = null
  v.owed = {}
  startLeaving(ctx, v)
  discardUnowed(ctx)
  count(ctx.world, 'visits.lost')
  ctx.events.push({ type: 'gaveUp', visitId: v.id })
}

/** Patience runs down while waiting for something, not while being served or using a place. */
export function isWaiting(world: World, pack: Pack, v: Visit): boolean {
  if (v.status !== 'active') return false
  const stage = currentStage(pack, v)
  if (stage?.kind === 'queue' || stage?.kind === 'reserve') return true
  return stage?.kind === 'task' && !findTask(world, v.taskId)?.active
}

function updateVisit(ctx: Ctx, v: Visit): void {
  const { world, pack } = ctx
  const a = actor(world, v.actorId)
  if (v.queueId) {
    const place = world.queues[v.queueId].indexOf(v.id)
    const spot = pack.queues.find((q) => q.id === v.queueId)!.slots[place]
    if (!isAt(a, spot)) a.dest = spot
  }
  const stage = currentStage(pack, v)
  if (stage?.kind === 'walk' && v.slot) a.dest = facilityDef(pack, v.slot.facilityId).slots[v.slot.index]
  walk(ctx, a)
  if (isWaiting(world, pack, v) && --v.patience <= 0) return giveUp(ctx, v)

  if (stage?.kind === 'queue' && v.queueId) {
    const head = world.queues[v.queueId][0] === v.id
    if (head && isAt(a, pack.queues.find((q) => q.id === v.queueId)!.slots[0])) advance(ctx, v)
  } else if (stage?.kind === 'reserve') {
    if (tryReserve(ctx, v, stage.tag)) advance(ctx, v)
  } else if (stage?.kind === 'walk' && v.slot) {
    if (!isAt(a, facilityDef(pack, v.slot.facilityId).slots[v.slot.index])) return
    facility(world, v.slot.facilityId).slots[v.slot.index] = 'inUse'
    advance(ctx, v)
  } else if (stage?.kind === 'wait') {
    v.timer++
    if (v.timer >= stage.ticks) advance(ctx, v)
  }
}

export function updateVisits(ctx: Ctx): void {
  const { world, pack } = ctx
  const gone = new Set<string>()
  for (const v of [...world.visits]) {
    if (v.status === 'active') {
      updateVisit(ctx, v)
      continue
    }
    const a = actor(world, v.actorId)
    if (isAt(a, pack.map.exit)) {
      gone.add(v.id)
      gone.add(a.id)
      continue
    }
    a.dest = pack.map.exit
    walk(ctx, a)
  }
  if (gone.size === 0) return
  world.visits = world.visits.filter((v) => !gone.has(v.id))
  world.actors = world.actors.filter((a) => !gone.has(a.id))
}
