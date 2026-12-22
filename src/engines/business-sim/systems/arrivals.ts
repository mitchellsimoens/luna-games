import type { ArchetypeDef, Pack } from '../content/schema'
import { tileCentre } from '../core/grid'
import { randomInt, weightedIndex } from '../core/rng'
import type { Actor, Visit, World } from '../core/types'
import { newId, type Ctx } from './context'
import { statBonus } from './stats'
import { enterStage } from './visits'

const RETRY_SPAWN_TICKS = 20
/** How soon somebody comes to a section that has just opened. */
const FIRST_VISIT_TICKS = 60

/** Whether this kind of customer comes now, and there is space in the line they would join. */
function mayCome(world: World, pack: Pack, a: ArchetypeDef): boolean {
  if (a.section && !world.zones.includes(a.section)) return false
  const [first] = a.stages
  const queue = pack.queues.find((q) => first.kind === 'queue' && q.id === first.queue)!
  return world.queues[queue.id].length < queue.slots.length
}

/** Between 75% and 125% of the usual gap. */
function nextGap(world: World, pack: Pack, everyTicks: number): number {
  const every = Math.floor((everyTicks * 100) / (100 + statBonus(world, pack, 'arrivals')))
  return Math.max(1, Math.floor((every * (75 + randomInt(world, 51))) / 100))
}

export function spawnCustomers(ctx: Ctx): void {
  spawnShared(ctx)
  for (const a of ctx.pack.archetypes) if (a.arrivals) spawnOnOwnClock(ctx, a, a.arrivals)
}

function spawnShared(ctx: Ctx): void {
  const { world, pack } = ctx
  if (world.tick < world.nextSpawnTick) return
  const kinds = pack.archetypes.filter((a) => !a.arrivals)
  const roomy = kinds.filter((a) => mayCome(world, pack, a))
  const here = world.visits.filter((v) => kinds.some((a) => a.id === v.archetype)).length
  if (roomy.length === 0 || here >= pack.arrivals.maxCustomers) {
    world.nextSpawnTick = world.tick + RETRY_SPAWN_TICKS
    return
  }
  const kind = roomy[weightedIndex(world, roomy.map((a) => a.weight))]
  world.nextSpawnTick = world.tick + nextGap(world, pack, pack.arrivals.everyTicks)
  admit(ctx, kind)
}

/** Touches nothing, random numbers included, while the section is closed: everyone else must come just the same. */
function spawnOnOwnClock(ctx: Ctx, a: ArchetypeDef, { everyTicks, max }: NonNullable<ArchetypeDef['arrivals']>): void {
  const { world, pack } = ctx
  if (a.section && !world.zones.includes(a.section)) return
  const clock = `nextSpawn.${a.id}`
  // No clock yet: the section has only just opened.
  world.counters[clock] ??= world.tick + Math.min(everyTicks, FIRST_VISIT_TICKS)
  if (world.tick < world.counters[clock]) return
  const here = world.visits.filter((v) => v.archetype === a.id).length
  if (here >= max || !mayCome(world, pack, a)) {
    world.counters[clock] = world.tick + RETRY_SPAWN_TICKS
    return
  }
  world.counters[clock] = world.tick + nextGap(world, pack, everyTicks)
  admit(ctx, a)
}

function admit(ctx: Ctx, kind: ArchetypeDef): void {
  const { world, pack } = ctx
  const customer: Actor = {
    id: newId(world, 'a'),
    kind: 'customer',
    role: null,
    look: kind.looks[randomInt(world, kind.looks.length)],
    pos: tileCentre(kind.lane?.start ?? pack.map.entrance),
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
