import { distanceSquared, sameTile, tileCentre, tileIndex, tileOf } from '../core/grid'
import type { Actor, Task } from '../core/types'
import { isCollect } from './cash'
import { count, facility, facilityDef, findTask, player, taskDef, type Ctx } from './context'
import { riding, worksThere } from './lifts'
import { canReachFrom, steer, walk } from './movement'
import { pairPull } from './partners'
import { addTo, available, carried, carriedTotal, freeSpace, isEndless, pickupAllowance } from './stock'
import { carryLimit, skillsOf } from './stats'
import { blockedFor, claim, collect, complete, handNeeds, missingNeed, release, supplyFor, work, workSpot } from './tasks'
import { taskFinished } from './visits'

const RETRY_TICKS = 100

/** Workers choose in list order, so whoever just finished goes last and free workers take turns. */
function goToBack({ world }: Ctx, a: Actor): void {
  world.actors = [...world.actors.filter((x) => x !== a), a]
}

/** One tick of an owned task: fetch what is missing, walk to the work spot, then work. */
function pursue(ctx: Ctx, a: Actor, task: Task): void {
  const { world, pack } = ctx
  const giveUp = () => {
    release(ctx, a)
    task.retryTick = world.tick + RETRY_TICKS
  }
  const { handsOn } = taskDef(pack, task.defId)
  // A save may hand a worker a job that has since become one for the player alone.
  if (handsOn && a.kind !== 'player') return giveUp()
  // Work done by hand takes as long as the player likes.
  if (world.tick >= task.leaseUntil && !(handsOn && task.active)) return giveUp()
  if (missingNeed(pack, task, a)) {
    if (!task.sourceId) return giveUp()
    const spot = facilityDef(pack, task.sourceId).work
    if (canReachFrom(a, spot)) {
      if (!collect(ctx, task, a)) giveUp()
      return
    }
    a.dest = spot
    if (!walk(ctx, a)) giveUp()
    return
  }
  // Nothing left to fetch, for instance because the player picked it up on the way.
  task.sourceId = null
  const spot = workSpot(pack, task)
  if (canReachFrom(a, spot)) {
    if (!a.step) a.dest = null
    if (work(ctx, task)) {
      complete(ctx, task, a)
      taskFinished(ctx, task)
      if (a.kind === 'worker') goToBack(ctx, a)
    }
    return
  }
  if (task.active) return release(ctx, a)
  a.dest = spot
  if (!walk(ctx, a)) giveUp()
}

/** Best job for an idle worker: important first, then long-waiting, then nearby. */
function chooseTask(ctx: Ctx, a: Actor): Task | null {
  const { world, pack, nav } = ctx
  const skills = skillsOf(pack, a)
  const grid = nav.gridFor(world.zones)
  let best: Task | null = null
  let bestScore = -Infinity
  for (const t of world.tasks) {
    const def = taskDef(pack, t.defId)
    if (def.handsOn || t.ownerId || t.retryTick > world.tick || !skills.includes(def.skill)) continue
    const distance = nav.fieldTo(world.zones, workSpot(pack, t))[tileIndex(grid, tileOf(a.pos))]
    if (distance < 0 || !worksThere(world, pack, a, workSpot(pack, t)) || blockedFor(world, pack, t, a)) continue
    const score =
      def.priority * 1000 + Math.min(world.tick - t.createdTick, 1200) - distance * 3 + pairPull(world, pack, t, distance)
    if (score > bestScore) {
      best = t
      bestScore = score
    }
  }
  return best
}

export function updateWorkers(ctx: Ctx): void {
  for (const a of ctx.world.actors) {
    if (a.kind !== 'worker' || riding(ctx.world, a)) continue
    if (!a.taskId) {
      const task = chooseTask(ctx, a)
      if (task) claim(ctx, task, a)
    }
    const task = findTask(ctx.world, a.taskId)
    if (task) pursue(ctx, a, task)
  }
}

/** At a shelf: pick up what open jobs need, best job first. Stopping there also fills up on its free item. */
function grab(ctx: Ctx, a: Actor, stopped: boolean): void {
  const { world, pack } = ctx
  const here = pack.facilities.find((f) => f.stock.length > 0 && canReachFrom(a, f.work))
  if (!here || !world.facilities.some((f) => f.id === here.id && f.unlocked)) return
  const limit = carryLimit(world, pack, a)
  // `wanted` is worth keeping in hand; `fromHere` is the part this shelf may supply.
  const wanted: Record<string, number> = {}
  const fromHere: Record<string, number> = {}
  let planned = 0
  const plan = (item: string, qty: number, supplied: boolean) => {
    const take = Math.min(qty, limit - planned)
    if (take <= 0) return
    wanted[item] = (wanted[item] ?? 0) + take
    if (supplied) fromHere[item] = (fromHere[item] ?? 0) + take
    planned += take
  }
  const open = world.tasks
    .filter((t) => !t.ownerId || t.ownerId === a.id)
    .sort((x, y) => taskDef(pack, y.defId).priority - taskDef(pack, x.defId).priority)
  for (const t of open) {
    const supply = supplyFor(pack, t)
    for (const n of handNeeds(pack, t))
      plan(n.item, t.item ? freeSpace(world, pack, t.facilityId, t.item) : n.qty, !supply || supply === here.id)
  }
  if (stopped && here.prefill) plan(here.prefill, limit, true)

  for (const { item, infinite } of here.stock) {
    let take = Math.min(
      (fromHere[item] ?? 0) - carried(a, item),
      available(world, pack, here.id, item),
      pickupAllowance(world, pack, item),
    )
    if (take <= 0) continue
    // Make space by putting down free supplies that no job needs.
    for (const other of Object.keys(a.carry)) {
      const spare = carried(a, other) - (wanted[other] ?? 0)
      if (spare > 0 && isEndless(pack, other)) addTo(a.carry, other, -spare)
    }
    take = Math.min(take, limit - carriedTotal(a))
    if (take <= 0) continue
    if (!infinite) addTo(world.facilities.find((f) => f.id === here.id)!.stock, item, -take)
    addTo(a.carry, item, take)
  }
}

/** Empties the hands of every item a place here takes back. */
function putBack(ctx: Ctx, a: Actor): void {
  const { world, pack, events } = ctx
  for (const f of pack.facilities) {
    if (f.takesBack.length === 0 || !facility(world, f.id).unlocked || !canReachFrom(a, f.work)) continue
    for (const item of f.takesBack) {
      const qty = carried(a, item)
      if (qty === 0) continue
      addTo(a.carry, item, -qty)
      count(world, 'putBack', qty)
      events.push({ type: 'putBack', item, qty })
    }
  }
}

/** The job at the player's feet, if any. Beats a worker who has not started yet. */
function taskInReach(ctx: Ctx, a: Actor): Task | null {
  const { world, pack } = ctx
  // At one spot, money is picked up before anything else is done there.
  const rank = (t: Task) => [
    distanceSquared(a.pos, tileCentre(workSpot(pack, t))),
    isCollect(pack, t) ? 0 : 1,
    -taskDef(pack, t.defId).priority,
  ]
  const ready = world.tasks.filter(
    (t) => !t.active && canReachFrom(a, workSpot(pack, t)) && !missingNeed(pack, t, a) && !blockedFor(world, pack, t, a),
  )
  // Work done by hand is only ever started on purpose.
  .filter((t) => !taskDef(pack, t.defId).handsOn)
  ready.sort((x, y) => {
    const [dx, cx, px] = rank(x)
    const [dy, cy, py] = rank(y)
    return dx - dy || cx - cy || px - py
  })
  return ready[0] ?? null
}

/** A job about to start waits while money at the same spot is picked up, and then goes on by itself. */
function moneyFirst(ctx: Ctx, a: Actor): void {
  const { world, pack } = ctx
  const current = findTask(world, a.taskId)
  // Work by hand is started on purpose, and would not start again by itself.
  if (!pack.cash || !current || current.active || isCollect(pack, current) || taskDef(pack, current.defId).handsOn) return
  const spot = workSpot(pack, current)
  if (!canReachFrom(a, spot) || missingNeed(pack, current, a)) return
  const money = world.tasks.find((t) => !t.active && isCollect(pack, t) && sameTile(workSpot(pack, t), spot))
  if (money) claim(ctx, money, a)
}

export function updatePlayer(ctx: Ctx): void {
  const a = player(ctx.world)
  // Nothing is picked up, started or steered from inside a lift.
  if (riding(ctx.world, a)) return
  const steering = a.steer.x !== 0 || a.steer.y !== 0
  if (steering) {
    a.dest = null
    a.step = null
    const current = findTask(ctx.world, a.taskId)
    if (current && !current.active) release(ctx, a)
    steer(ctx, a)
  }
  const current = findTask(ctx.world, a.taskId)
  if (current?.active && !canReachFrom(a, workSpot(ctx.pack, current))) release(ctx, a)
  if (!findTask(ctx.world, a.taskId)?.sourceId) grab(ctx, a, !steering && !a.taskId)
  if (!a.taskId) {
    const task = taskInReach(ctx, a)
    if (task) claim(ctx, task, a)
  }
  moneyFirst(ctx, a)
  const task = findTask(ctx.world, a.taskId)
  if (task) pursue(ctx, a, task)
  else if (!steering) putBack(ctx, a)
}

