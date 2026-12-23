import { RESTING } from '../content/journeyChecks'
import { effectivePack } from '../content/layouts'
import { buildGrid } from '../content/packGrid'
import type { Pack } from '../content/schema'
import { isWalkable, tileOf } from '../core/grid'
import { SCORED, scoredKey } from '../core/scored'
import type { World } from '../core/types'
import { badMoney } from './cash'
import { laneOf } from './context'
import { lostDrivers } from './drivers'
import { badRides } from './lifts'
import { lostWants } from './orders'
import { carriedTotal, promised } from './stock'
import { carryLimit } from './stats'

/** Everything that must be true between ticks. Returns a description of each broken rule. */
export function checkInvariants(world: World, base: Pack): string[] {
  const pack = effectivePack(base, world.counters)
  const references = badReferences(world, pack)
  // The remaining checks look things up by id, so they need sound references.
  if (references.length > 0) return references
  return [...badAmounts(world, pack), ...badPlaces(world, pack), ...badOwnership(world), ...badPositions(world, pack), ...badMoney(world, pack), ...badRides(world, pack)]
}

function badReferences(world: World, pack: Pack): string[] {
  const out: string[] = []
  const ids = (defs: ReadonlyArray<{ id: string }>) => new Set(defs.map((d) => d.id))
  const known = {
    facility: ids(pack.facilities),
    task: ids(pack.tasks),
    item: ids(pack.items),
    archetype: ids(pack.archetypes),
    role: ids(pack.roles),
    zone: ids(pack.map.sections),
    upgrade: ids(pack.upgrades),
    queue: ids(pack.queues),
  }
  const need = (kind: keyof typeof known, id: string | null, who: string) => {
    if (id !== null && !known[kind].has(id)) out.push(`${who} refers to unknown ${kind} "${id}"`)
  }
  if (world.packId !== pack.id) out.push(`this save belongs to "${world.packId}"`)
  if (world.actors.filter((a) => a.kind === 'player').length !== 1) out.push('there must be exactly one player')
  for (const f of pack.facilities) if (!world.facilities.some((s) => s.id === f.id)) out.push(`facility "${f.id}" is missing`)
  for (const [kind, list] of Object.entries({ actor: world.actors, visit: world.visits, task: world.tasks, entry: world.ledger, facility: world.facilities }))
    if (new Set(list.map((x) => x.id)).size !== list.length) out.push(`duplicate ${kind} id`)
  // Ids look like "v12". Reusing one would, for example, make a new payment look already paid.
  const numbers = [...world.actors, ...world.visits, ...world.tasks].map((x) => Number(/\d+$/.exec(x.id)?.[0] ?? 0))
  if (numbers.some((n) => n >= world.nextId)) out.push('the next id is already in use')
  if (new Set(world.tasks.map((t) => t.key)).size !== world.tasks.length) out.push('duplicate task key')

  for (const a of world.actors) {
    need('role', a.role, a.id)
    if (a.kind === 'worker' && a.role === null) out.push(`${a.id} has no role`)
    for (const item of Object.keys(a.carry)) need('item', item, a.id)
  }
  for (const v of world.visits) {
    need('archetype', v.archetype, v.id)
    need('facility', v.slot?.facilityId ?? null, v.id)
    need('queue', v.queueId, v.id)
    if (!world.actors.some((a) => a.id === v.actorId && a.kind === 'customer')) out.push(`${v.id} has no customer`)
    for (const item of Object.keys(v.owed)) need('item', item, v.id)
  }
  for (const a of world.actors)
    if (a.kind === 'customer' && !world.visits.some((v) => v.actorId === a.id)) out.push(`${a.id} has no visit`)
  for (const t of world.tasks) {
    need('task', t.defId, t.id)
    need('facility', t.facilityId, t.id)
    need('facility', t.sourceId, t.id)
    need('facility', t.intoId, t.id)
    need('item', t.item, t.id)
  }
  for (const f of world.facilities) {
    need('facility', f.id, 'the save')
    const def = pack.facilities.find((d) => d.id === f.id)
    if (def && def.slots.length !== f.slots.length) out.push(`${f.id} has the wrong number of places`)
    for (const item of Object.keys(f.stock))
      if (def && !def.stock.some((s) => s.item === item)) out.push(`${f.id} cannot hold "${item}"`)
  }
  for (const z of world.zones) need('zone', z, 'the save')
  for (const u of Object.keys(world.levels)) need('upgrade', u, 'the save')
  for (const q of Object.keys(world.queues)) need('queue', q, 'the save')
  return out
}

function badAmounts(world: World, pack: Pack): string[] {
  const out: string[] = []
  const bad = (n: number) => !Number.isSafeInteger(n) || n < 0
  if (bad(world.wallet)) out.push(`wallet is ${world.wallet}`)
  for (const def of pack.facilities) {
    const state = world.facilities.find((f) => f.id === def.id)!
    for (const s of def.stock) {
      const qty = state.stock[s.item] ?? 0
      if (bad(qty) || qty > s.capacity) out.push(`${def.id} holds ${qty} ${s.item}`)
      if (!s.infinite && promised(world, pack, def.id, s.item) > qty) out.push(`${def.id} promised more ${s.item} than it has`)
    }
  }
  for (const a of world.actors) {
    if (Object.values(a.carry).some(bad)) out.push(`${a.id} carries a bad amount`)
    if (carriedTotal(a) > carryLimit(world, pack, a)) out.push(`${a.id} carries too much`)
  }
  for (const { id, madeToOrder } of pack.items) {
    if (!madeToOrder) continue
    const made =
      world.facilities.reduce((n, f) => n + (f.stock[id] ?? 0), 0) + world.actors.reduce((n, a) => n + (a.carry[id] ?? 0), 0)
    const owed = world.visits.reduce((n, v) => n + (v.owed[id] ?? 0), 0)
    if (made !== owed) out.push(`${made} ${id} exist but customers are owed ${owed}`)
  }
  for (const c of Object.keys(world.counters))
    if (c.startsWith(SCORED) && !world.visits.some((v) => scoredKey(v) === c)) out.push(`${c} has outlived its visit`)
  for (const c of lostWants(world)) out.push(`${c} has outlived its visit`)
  for (const c of lostDrivers(world, pack)) out.push(`${c} has nobody to belong to`)
  for (const u of pack.upgrades) if ((world.levels[u.id] ?? 0) > u.costs.length) out.push(`${u.id} is above its top level`)
  return out
}

function badPlaces(world: World, pack: Pack): string[] {
  const out: string[] = []
  for (const f of world.facilities) {
    f.slots.forEach((status, index) => {
      const holders = world.visits.filter((v) => v.slot?.facilityId === f.id && v.slot.index === index).length
      const jobs = world.tasks.filter((t) => t.facilityId === f.id && t.slotIndex === index).length
      const taken = status === 'reserved' || status === 'inUse'
      if (holders !== (taken ? 1 : 0)) out.push(`${f.id} place ${index} is ${status} but held by ${holders}`)
      if (jobs !== (status === 'blocked' ? 1 : 0)) out.push(`${f.id} place ${index} is ${status} with ${jobs} jobs`)
    })
  }
  for (const v of world.visits) {
    const stages = pack.archetypes.find((a) => a.id === v.archetype)!.stages
    if (v.slot && v.slot.index >= world.facilities.find((f) => f.id === v.slot!.facilityId)!.slots.length)
      out.push(`${v.id} holds a place that does not exist`)
    const stage = stages[v.stage]
    // Every other kind is passed through at once, so nobody could ever move a customer on from it.
    if (v.status === 'active' && !(stage && RESTING.has(stage.kind))) out.push(`${v.id} is stuck between stages`)
    if (v.status === 'active' && stage?.kind === 'queue' && v.queueId !== stage.queue) out.push(`${v.id} is not in its queue`)
    if (v.slot && !world.facilities.find((f) => f.id === v.slot!.facilityId)!.unlocked) out.push(`${v.id} holds a locked place`)
    if (v.status === 'active' && (stage?.kind === 'task') !== (v.taskId !== null)) out.push(`${v.id} and its task disagree`)
    if (v.status === 'active' && stage?.kind === 'walk' && !v.slot) out.push(`${v.id} has nowhere to walk to`)
  }
  for (const [queue, line] of Object.entries(world.queues)) {
    if (line.length > pack.queues.find((q) => q.id === queue)!.slots.length) out.push(`queue ${queue} is too long`)
    if (new Set(line).size !== line.length) out.push(`queue ${queue} repeats a customer`)
    for (const id of line)
      if (world.visits.find((v) => v.id === id)?.queueId !== queue) out.push(`queue ${queue} lists ${id} wrongly`)
  }
  for (const v of world.visits) if (v.queueId && !world.queues[v.queueId].includes(v.id)) out.push(`${v.id} is missing from its queue`)
  return out
}

function badOwnership(world: World): string[] {
  const out: string[] = []
  for (const t of world.tasks) {
    if (t.ownerId && world.actors.find((a) => a.id === t.ownerId)?.taskId !== t.id) out.push(`${t.id} has a lost owner`)
    if (!t.ownerId && (t.active || t.sourceId || t.intoId)) out.push(`${t.id} is unowned but under way`)
    if (t.visitId && world.visits.find((v) => v.id === t.visitId)?.taskId !== t.id) out.push(`${t.id} has a lost customer`)
  }
  for (const a of world.actors)
    if (a.taskId && world.tasks.find((t) => t.id === a.taskId)?.ownerId !== a.id) out.push(`${a.id} has a lost task`)
  for (const v of world.visits)
    if (v.taskId && !world.tasks.some((t) => t.id === v.taskId)) out.push(`${v.id} waits for a missing task`)
  return out
}

function badPositions(world: World, pack: Pack): string[] {
  const floor = buildGrid(pack, world.zones)
  const lane = pack.archetypes.some((a) => a.lane) ? buildGrid(pack, world.zones, 'lane') : floor
  return world.actors.flatMap((a) => {
    const onLane = laneOf(world, pack, a) !== undefined
    const grid = onLane ? lane : floor
    const spots = [tileOf(a.pos), ...(a.dest ? [a.dest] : []), ...(a.step ? [a.step] : [])]
    return spots.every((t) => isWalkable(grid, t.x, t.y)) ? [] : [`${a.id} is ${onLane ? 'off the lane' : 'inside a wall'}`]
  })
}
