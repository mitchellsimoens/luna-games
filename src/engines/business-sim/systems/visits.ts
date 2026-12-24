import type { ArchetypeDef, Pack, Stage } from '../content/schema'
import { weightedIndex } from '../core/rng'
import { isScored } from '../core/scored'
import type { SlotRef, Task, Visit, World } from '../core/types'
import { leaveMoney, moneyMoved, payNow } from './cash'
import { actor, count, facility, facilityDef, findTask, findVisit, laneOf, taskDef, type Ctx } from './context'
import { awaitsMove, decorBonus } from './decor'
import { driveOff, getOut, parked } from './drivers'
import { stepDone } from './growing'
import { forgetRider } from './lifts'
import { isAt, walk } from './movement'
import { placeOrder, settleAmount } from './orders'
import { dirtyPartner, forgetEarly, openPartner, partnerExtra, partnerReady } from './partners'
import { tipFor } from './rush'
import { countDone, forget, score, wasHappy } from './scoring'
import { available, discardUnowed, stockDef } from './stock'
import { cancelTask, openTask } from './tasks'
import { isShut } from './upkeep'

const archetype = (pack: Pack, id: string): ArchetypeDef => pack.archetypes.find((a) => a.id === id)!
export const currentStage = (pack: Pack, v: Visit): Stage | undefined => archetype(pack, v.archetype).stages[v.stage]

function leaveQueue(world: World, v: Visit): void {
  if (!v.queueId) return
  world.queues[v.queueId] = world.queues[v.queueId].filter((id) => id !== v.id)
  v.queueId = null
}

/** The place somebody would get now. Offering a stop and reserving it both ask here, so they always agree. */
function freePlace({ world, pack }: Ctx, tag: string): SlotRef | null {
  for (const f of pack.facilities) {
    if (!f.tags.includes(tag) || awaitsMove(world, pack, f.id)) continue
    const state = facility(world, f.id)
    if (isShut(world, pack, f.id)) continue
    const index = state.unlocked ? state.slots.indexOf('free') : -1
    if (index >= 0 && partnerReady(world, pack, f.id)) return { facilityId: f.id, index }
  }
  return null
}

function tryReserve(ctx: Ctx, v: Visit, tag: string): boolean {
  if (v.slot) return true
  const place = freePlace(ctx, tag)
  if (!place) return false
  facility(ctx.world, place.facilityId).slots[place.index] = 'reserved'
  v.slot = place
  return true
}

function vacate(ctx: Ctx, v: Visit, task: string | undefined): void {
  if (!v.slot) return
  const { facilityId, index } = v.slot
  const partner = openPartner(ctx.world, ctx.pack, facilityId)
  facility(ctx.world, facilityId).slots[index] = task ? 'blocked' : 'free'
  if (task) openTask(ctx, { key: `slot:${facilityId}:${index}`, defId: task, facilityId, slotIndex: index })
  if (task && partner) dirtyPartner(ctx, partner)
  forgetEarly(ctx.world, facilityId)
  if (!task) driveOff(ctx.world, facilityId, index)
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
    ({ inStock, whileFree }) =>
      (!whileFree || freePlace(ctx, whileFree) !== null) &&
      // Endless supplies are for refilling; customers are only offered what is out on a shelf.
      (!inStock ||
        pack.facilities.some((f) => !stockDef(pack, f.id, inStock)?.infinite && available(world, pack, f.id, inStock) > 0)),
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

/** Starts a stage. Instant stages (paying, choosing, scoring, leaving a place) run straight on to the next. */
export function enterStage(ctx: Ctx, v: Visit): void {
  const { world, pack } = ctx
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
    case 'task': {
      const facilityId = workplace(ctx, v, stage.at)
      v.taskId = openTask(ctx, { key: `visit:${v.id}:${stage.id}`, defId: stage.task, facilityId, visitId: v.id }).id
      if (taskDef(pack, stage.task).news) ctx.events.push({ type: 'asked', defId: stage.task, facilityId })
      return
    }
    case 'getOut':
      getOut(ctx, v, stage.to)
      return advance(ctx, v)
    case 'wait':
      v.timer = 0
      return
    case 'settle': {
      const id = `pay:${v.id}:${stage.id}`
      const plain = settleAmount(world, v, stage) + partnerExtra(world, pack, v.slot?.facilityId, stage)
      const price = plain + decorBonus(world, pack, v.slot?.facilityId, plain)
      const tip = tipFor(world, pack, price)
      if (tip > 0) count(world, 'tips', tip)
      if (stage.leaves) leaveMoney(ctx, v.slot!.facilityId, price + tip)
      else payNow(ctx, v.actorId, id, price, tip, stage.reason)
      return advance(ctx, v)
    }
    case 'order':
      placeOrder(ctx, v, stage)
      return advance(ctx, v)
    case 'choose':
      v.stage = stageIndex(pack, v, choose(ctx, stage))
      return enterStage(ctx, v)
    case 'score':
      score(world, v)
      v.patience = v.maxPatience
      return advance(ctx, v)
    case 'release':
      vacate(ctx, v, stage.task)
      return advance(ctx, v)
  }
}

/** Called when a task belonging to a visit has been completed. */
export function taskFinished(ctx: Ctx, task: Task): void {
  moneyMoved(ctx, task)
  stepDone(ctx, task)
  parked(ctx.world, task)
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
  startLeaving(ctx, v)
  ctx.events.push({ type: 'left', visitId: v.id, happy: countDone(ctx.world, v) })
}

function giveUp(ctx: Ctx, v: Visit): void {
  const task = findTask(ctx.world, v.taskId)
  if (task) cancelTask(ctx, task)
  v.taskId = null
  v.owed = {}
  startLeaving(ctx, v)
  discardUnowed(ctx)
  const scored = isScored(ctx.world, v)
  count(ctx.world, scored ? 'visits.leftEarly' : 'visits.lost')
  ctx.events.push({ type: 'gaveUp', visitId: v.id, scored, happy: wasHappy(ctx.world, v) })
}

/** Whether this customer is standing in a line where nobody minds waiting. */
function inPatientLine(pack: Pack, v: Visit): boolean {
  if (!v.queueId) return false
  // They keep their place in line until they walk off, so the line may have been a few stages ago.
  const sofar = archetype(pack, v.archetype).stages.slice(0, v.stage + 1)
  return sofar.flatMap((s) => (s.kind === 'queue' && s.queue === v.queueId ? [s.patient] : [])).at(-1) ?? false
}

/** Patience runs down while waiting for something, not while being served or using a place. */
function isWaiting(world: World, pack: Pack, v: Visit): boolean {
  if (v.status !== 'active' || inPatientLine(pack, v)) return false
  const stage = currentStage(pack, v)
  if (stage?.kind === 'queue' || stage?.kind === 'reserve') return true
  return stage?.kind === 'task' && !stage.patient && !findTask(world, v.taskId)?.active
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
    const wayOut = laneOf(world, pack, a)?.end ?? pack.map.exit
    if (isAt(a, wayOut)) {
      forget(world, v)
      forgetRider(world, a.id)
      gone.add(v.id)
      gone.add(a.id)
      continue
    }
    a.dest = wayOut
    walk(ctx, a)
  }
  if (gone.size === 0) return
  world.visits = world.visits.filter((v) => !gone.has(v.id))
  world.actors = world.actors.filter((a) => !gone.has(a.id))
}
